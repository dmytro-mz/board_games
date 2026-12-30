"""What the page keeps to itself (a card in large, a number being chosen, a question of its own) goes when the game
moves on. Runs the real client in Chrome; skipped where there is none. Bigger tours of the page:
scripts/witcher/ui_check.py and shot.py."""

from __future__ import annotations

import asyncio
import base64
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

from demo import TOKEN, prepare, serving
from fits import tiny, unfit
from playwright.async_api import Page, async_playwright, expect
from questions import HEROES, collect, named
from shot import (
    CHROME,
    OWNER,
    away,
    back,
    clean,
    faces,
    monsters,
    obstacles,
    on_screen,
    own,
    pick_of_five,
    put_away,
    region_taken,
    reroll,
    resolve,
    show,
    signs,
    where_to,
    which_kind,
    which_region,
)
from stable import put

from boardgames.testing import game_app
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game
from witcher.game.public import catalogue
from witcher.web.room import Room

pytestmark = pytest.mark.skipif(not Path(CHROME).exists(), reason="needs Chrome")

PATIENCE = 20000  # eight test workers may each run a browser
CARD, USE, ASK = ".v-zoom", ".v-zoom .zact .act", ".ask"


def free_port() -> int:
    with contextlib.closing(socket.socket()) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextlib.asynccontextmanager
async def table(
    size: tuple[int, int] = (1440, 900),
    heroes: tuple[str, ...] = ("triss", "geralt"),
    motion: str = "reduce",
    touch: bool = False,
) -> AsyncIterator:
    room = prepare("play", 3, 3, heroes)
    room.delay_scale = 5000.0  # the bots wait while we look
    async with serving(game_app("witcher", delay_scale=0.0), room, free_port()) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(
            viewport={"width": size[0], "height": size[1]}, reduced_motion=motion, has_touch=touch
        )
        page.set_default_timeout(PATIENCE)
        expect.set_options(timeout=PATIENCE)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_selector("#tbl .tray", state="attached")
        if await page.locator(".rot-box .btn").count():
            await page.click(".rot-box .btn")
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


# ------------------------------------------------------------------ nothing hides a question
DESKTOP, PHONE, UPRIGHT, TABLET = (1440, 900), (844, 390), (390, 844), (820, 1180)


def offered(room: Room) -> None:
    """Another hero, whose turn it is, offers the player a trade."""
    g, s = clean(room)
    o = (s + 1) % g.n
    g.P[o].update(loc=g.P[s]["loc"], gold=5)
    g.turn, g.pending = g._new_turn(o), {"kind": "turn", "who": o}
    room._apply(o, {"t": "trade", "s": s, "give": {"g": 1}, "get": {}})


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_a_question_is_in_front_whatever_the_player_had_open(size):
    questions = (
        (offered, ".dock .btn.pri"),
        (pick_of_five, ".v-pick .pickc"),
        (signs("sword", "shield", "shield", "sign"), ".v-battle .bgo .btn.pri"),
    )

    async def scene(page: Page, room: Room) -> None:
        async def press(action: str) -> None:
            await page.evaluate("(a) => document.querySelector(`[data-a='${a}']`).click()", action)

        opened = {
            "sheet|0": ".v-hero",
            "zoom|XPTC_4|1": ".v-zoom",
            "view|ffd": ".v-pick.pile, .v-pick",
            "mons|red": ".v-pick .mdown",
            "chat": ".drawer",
            "menu": ".menu",
            "rules": ".backdrop",
            "rename": ".backdrop",
        }
        for k, (panel, sel) in enumerate(opened.items()):
            g, s = clean(room)
            own(g, "ESC_1")
            g.turn, g.pending = g._new_turn(1 - s), {"kind": "turn", "who": 1 - s}
            g.P[s]["dev"] = [{"id": "XPTC_4", "ch": 1}]
            g.Z["red"]["mon"] = [{"id": "ESC_1", "up": 0}]
            g.ffdisc = g.ffdisc or [g.ffdeck.pop()]
            room._step += 1
            show(room)
            if size != DESKTOP:
                await page.click("[data-a='tab|map']")
            await expect(page.locator(".dock:not(.wait), .modal")).to_have_count(0)
            if panel == "rename":
                await press("menu")
                await page.wait_for_selector(".menu")
            await press(panel)
            await page.wait_for_selector(sel, timeout=6000)
            ask, control = questions[k % len(questions)]
            room._step += 1
            ask(room)
            await page.wait_for_selector(control, timeout=6000)
            assert await on_screen(page, control), f"{panel} hides the question"
            assert await page.locator(".backdrop, .v-hero, .v-zoom, .menu").count() == 0

    play(scene, size=size, heroes=("geralt", "triss"))


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_using_a_card_from_the_hero_sheet_shows_what_it_asks(size):
    async def scene(page: Page, room: Room) -> None:
        seat_with(room, gf=[{"id": "GFC_17", "ch": None}], gold=2)  # leads of a colour of your choice
        if size != DESKTOP:
            await page.click("[data-a='tab|players']")
        await page.click(".hero.me .av")
        await page.click(".v-hero .pgf .ctile")
        uses = page.locator(USE)
        await expect(uses).to_have_count(2)
        assert "2 leads" in await uses.nth(0).inner_text()
        assert "3 leads" in await uses.nth(1).inner_text()  # what the extra gold buys
        await uses.nth(1).click()
        await page.wait_for_selector(".dock .colb")
        assert await on_screen(page, ".dock .colb")
        await expect(page.locator(".v-hero")).to_have_count(0)
        await page.keyboard.press("1")
        await expect(page.locator(".dock .colb")).to_have_count(0)

    play(scene, size=size)


def test_a_card_stays_open_when_the_turn_begins_and_a_word_says_so():
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        g.turn, g.pending = g._new_turn(1 - s), {"kind": "turn", "who": 1 - s}
        show(room)
        await page.click(".hero.me .av")
        await page.wait_for_selector(".v-hero")
        next_turn(room)
        await expect(page.locator(".toast")).to_have_text("It is your turn")
        await expect(page.locator(".v-hero")).to_have_count(1)

    play(scene)


# ------------------------------------------------------------------ what is told over the board
def tell(room: Room, *events: dict[str, Any]) -> None:
    room._emit({"kind": "move", "seat": 0, "events": list(events)})


def rolled(s: int, card: str, ok: int = 0) -> dict[str, Any]:
    return {"e": "roll", "s": s, "faces": ["ritual"], "ok": ok, "card": card}


def test_a_result_tells_only_what_its_own_card_brought():
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        tell(
            room,
            rolled(s, "XPTC_13", 1),
            {"e": "gold", "s": s, "n": 2, "by": "XPTC_13"},
            {"e": "invcard", "s": s, "card": "TMD_5"},
            {"e": "lead", "s": s, "c": "p", "n": 3, "by": "TMD_5"},
            {"e": "vp", "s": s, "n": 4},
        )
        await page.wait_for_selector(".bres")
        assert (await page.inner_text(".bres .brg")).strip() == "+2"

    play(scene)


# notes what shows over the board, frame by frame: what was there, and what lay on something else
WATCH = """() => {
  const seen = (window.__seen = []), clash = (window.__clash = new Set());
  const over = (p, q) => Math.min(p.right, q.right) > Math.max(p.left, q.left) + 1
    && Math.min(p.bottom, q.bottom) > Math.max(p.top, q.top) + 1;
  const look = () => {
    const now = [...document.querySelectorAll(".bres, .reveal, .banner")];
    for (const e of now) if (!e._seen) { e._seen = true; seen.push(e.textContent.trim().slice(0, 400)); }
    const at = now.map((e) => e.getBoundingClientRect());
    now.forEach((a, i) => now.slice(i + 1).forEach((b, k) => {
      if (over(at[i], at[i + 1 + k])) clash.add(`${a.className} on ${b.className}`); }));
    requestAnimationFrame(look);
  };
  look(); }"""


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_results_cards_and_banners_never_lie_on_each_other(size):
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        o = 1 - s
        g.turn, g.pending = g._new_turn(o), {"kind": "turn", "who": o}
        show(room)
        await page.wait_for_timeout(200)
        await page.evaluate(WATCH)
        first, second, third = "TMD_5", "TMD_6", "BFC_7"
        tell(room, {"e": "turn", "s": o, "round": 3}, {"e": "invcard", "s": o, "card": first}, rolled(o, first))
        await page.wait_for_timeout(300)
        tell(
            room,
            rolled(o, "XPGC_1"),
            {"e": "invdraw", "s": o, "cards": [second, "TMD_7", "TMD_8"], "n": 3, "reveal": 1},
            {"e": "ffcard", "s": o, "card": third},
        )
        for _ in range(12):  # one at a time: each waits for its OK
            if await page.evaluate("window.__seen.length >= 4 && !document.querySelector('.bres, .reveal')"):
                break
            ok = page.locator(".bres:not(.out) .okbtn, .reveal:not(.out) .okbtn")
            await ok.first.wait_for()
            await page.wait_for_timeout(150)
            await ok.first.click()
            await page.wait_for_timeout(300)
        seen, clash = await page.evaluate("[window.__seen, [...window.__clash]]")
        assert not clash
        titles = {c: (C.INV.get(c) or C.FATE.get(c))["title"] for c in (first, second, third)}
        for title in titles.values():
            assert any(title in x for x in seen), (title, seen)
        order = [next(i for i, x in enumerate(seen) if t in x) for t in titles.values()]
        assert order == sorted(order), seen  # in the order it happened

    play(scene, size=size, motion="no-preference")


def test_the_question_after_a_roll_waits_for_the_result_and_comes_when_it_is_put_away():
    async def scene(page: Page, room: Room) -> None:
        _g, s = clean(room)
        resolve(room, [("roll", 1, (("wound_n", 1, 0),), (("wound_n", 1, 0),), ())], s, card="TMD_38")
        await page.wait_for_selector(".bres")
        dock = page.locator(".dock .opt.go")
        await expect(dock.first).to_be_hidden()
        await page.click(".bres .okbtn")
        await expect(dock.first).to_be_visible(timeout=700)

    play(scene, motion="no-preference")


def test_what_others_did_is_read_before_your_question_comes():
    async def scene(page: Page, room: Room) -> None:
        _g, s = clean(room)
        for card in ("TMD_5", "TMD_7", "TMD_12", "TMD_13"):
            tell(room, rolled(1 - s, card))
        await page.wait_for_selector(".bres")
        resolve(room, [("roll", 1, (("wound_n", 1, 0),), (("wound_n", 1, 0),), ())], s, card="TMD_38")
        dock = page.locator(".dock .opt.go").first
        await page.wait_for_timeout(2500)
        await expect(dock).to_be_hidden()  # nothing goes away by itself
        await put_away(page)
        await expect(dock).to_be_visible(timeout=2000)

    play(scene)


def test_every_seat_keeps_its_reaction_for_its_full_time():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        member = room.host_id
        emoji = room.REACTIONS[0]
        room.handle(member, {"type": "react", "emoji": emoji})
        await page.wait_for_selector(".hero.me .react")
        await page.wait_for_timeout(2500)
        room.handle(member, {"type": "react", "emoji": emoji})
        await page.wait_for_timeout(2500)
        await expect(page.locator(".hero.me .react")).to_have_count(1)
        await expect(page.locator(".hero.me .react")).to_have_count(0)

    play(scene)


def test_a_monster_does_not_fly_over_an_open_dialog():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        await page.evaluate("""() => {
          window.__flew = 0;
          const count = (list) => { for (const m of list) for (const n of m.addedNodes)
            if (n.classList?.contains("flyer")) window.__flew++; };
          new MutationObserver(count).observe(document, { childList: true, subtree: true }); }""")
        come = {"e": "mon_in", "reg": "red", "tier": "bronze", "up": 0, "card": None}
        tell(room, come)
        await page.wait_for_function("window.__flew === 1")
        await page.click(".hero.me .av")
        await page.wait_for_selector(".v-hero")
        tell(room, come)
        await page.wait_for_timeout(500)
        assert await page.evaluate("window.__flew") == 1  # it waits until the first one was read
        await page.evaluate("document.querySelector('.okbtn').click()")
        await page.wait_for_timeout(600)
        assert await page.evaluate("window.__flew") == 1

    play(scene, motion="no-preference")


# ------------------------------------------------------------------ small screens and long lists
@pytest.mark.parametrize("size", [DESKTOP, PHONE, (667, 375), UPRIGHT, (360, 640), TABLET])
def test_every_word_of_a_battle_can_be_read(size):
    async def scene(page: Page, room: Room) -> None:
        signs("shield", "sword", "shield", "sign", "dodgeshield", "dsword")(room)
        await page.wait_for_selector(".v-battle")
        assert await tiny(page) == [] and await unfit(page) == []
        g, s = clean(room)
        own(g, "EBC_8")
        g.P[s]["dev"] = [{"id": "XPGC_1", "ch": 1}, {"id": "XPGC_14", "ch": 1}]
        g.Z[g.region(s)] = {"ff": 0, "mon": [{"id": "EBC_8", "up": 1}]}
        g.turn.update(n=2, acts=["travel", "rest"])
        room._apply(s, {"t": "end"})
        words = ".foelines .fl" if size[0] < 700 or size == PHONE else ".v-battle .m3tx .ln"
        await expect(page.locator(words)).to_have_count(len(C.MONSTER["EBC_8"]["clauses"]))
        await expect(page.locator(words).last).to_be_visible()
        assert await tiny(page) == [] and await unfit(page) == []

    play(scene, size=size, heroes=("geralt", "triss"))


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_no_card_of_a_hero_is_dropped_without_a_word(size):
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        devs = [c for c, x in C.DEV.items() if x["hero"] == "yarpen"]
        for n in (3, 7, len(devs)):
            g.P[s]["dev"] = [{"id": c, "ch": 1} for c in devs[:n]]
            show(room)
            if size != DESKTOP:
                await page.click("[data-a='tab|players']")
            mine = page.locator(".hero.me .dchip:not(.more)")
            await expect(mine).to_have_count(n + 4)
            shown = sum([await mine.nth(i).is_visible() for i in range(n + 4)])
            more = page.locator(".hero.me .dchip.more")
            if shown < n + 4:  # the box stays as large as it is: the rest is counted
                assert n >= 7
                assert await more.inner_text() == f"+{n + 4 - shown} more"
                assert await on_screen(page, ".hero.me .dchip.more")
            else:
                await expect(more).to_be_hidden()
            assert await unfit(page) == [], n

    play(scene, size=size, heroes=("yarpen", "triss"))


@pytest.mark.parametrize("size", [PHONE, (667, 375), (568, 320), UPRIGHT, (360, 640), TABLET])
def test_the_zoom_button_covers_nothing_of_the_board(size):
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        await page.click("[data-a='tab|map']")
        zoom, board = [await page.locator(x).bounding_box() for x in (".mzoom", ".bscale")]
        assert zoom["y"] + zoom["height"] <= board["y"] and await on_screen(page, ".mzoom")
        await page.click(".mzoom")
        assert (await page.locator(".bscale").bounding_box())["width"] > board["width"] * 1.2
        assert (
            await page.evaluate("document.querySelector('.top').scrollWidth <= innerWidth") and await unfit(page) == []
        )

    play(scene, size=size)


# ------------------------------------------------------------------ the table's own controls
@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_the_host_hands_an_absent_fighter_to_the_autopilot_from_the_battle(size):
    async def scene(page: Page, room: Room) -> None:
        away(room)
        other = room.game.active
        room.game.P[other]["dev"] = [{"id": "XPGC_1", "ch": 1}]
        faces(room.game, "sword", "sword", "sword", "sign")
        resolve(room, C.INV["TCD_2"]["ops"], other, card="TCD_2")
        await expect(page.locator(".v-battle .bgo")).to_contain_text("is away")
        assert await on_screen(page, ".v-battle .bgo .btn.pri")
        await page.click(".v-battle .bgo .btn.pri")
        await expect(page.locator(".v-battle .bgo .btn.pri")).to_have_count(0)
        assert room.seats[other].autoplay
        back(room)

    play(scene, size=size)


def test_the_sound_entry_follows_the_slider_and_always_brings_the_sound_back():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        await page.click("#b2")
        entry, slider = page.locator("[data-a=mute]"), page.locator("[data-vol]")
        await expect(entry).to_contain_text("Sound is on")
        await slider.fill("0")
        await expect(entry).to_contain_text("Sound is off")
        await entry.click()
        await expect(entry).to_contain_text("Sound is on")
        assert await slider.input_value() == "60"
        await entry.click()
        await expect(entry).to_contain_text("Sound is off")
        await slider.fill("30")
        await expect(entry).to_contain_text("Sound is on")

    play(scene)


def test_a_new_name_reaches_the_table():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        await page.click("#b2")
        await page.click("[data-a=rename]")
        await page.fill(".modal2 input", "W" * 20)
        await page.click(".modal2 .btn.pri")
        await expect(page.locator(".hero.me .pn")).to_have_text("W" * 20)
        assert await unfit(page) == []
        room._to_lobby()
        for w, h in (DESKTOP, PHONE, UPRIGHT):
            await page.set_viewport_size({"width": w, "height": h})
            await page.wait_for_selector(".v-lobby .seatr")
            await page.wait_for_timeout(250)
            assert await unfit(page) == [], (w, h)

    play(scene)


# ------------------------------------------------------------------ what was drawn or rolled is seen, then what follows
# notes when each thing over the board was in sight, and how long a card lay flat (turned over) before it began to fade
CLOCK = """() => {
  const log = (window.__log = []), t0 = performance.now();
  const what = ".reveal, .bres, .v-battle, .v-over, .v-pick, .dock:not(.wait)";
  const look = () => {
    const t = performance.now() - t0;
    for (const e of document.querySelectorAll(what)) {
      if (getComputedStyle(e).visibility === "hidden" || e.classList.contains("out")) continue;
      let r = log.find((x) => x.e === e);
      if (!r) log.push((r = { e, kind: e.className.split(" ").pop(), text: e.textContent, from: t }));
      const face = e.querySelector(".rface"), turn = face && getComputedStyle(face).transform;
      if (!r.flat && (!face || turn === "none" || turn === "matrix(1, 0, 0, 1, 0, 0)")) r.flat = t;
      r.to = t;
    }
    requestAnimationFrame(look);
  };
  look(); }"""
SEEN = "window.__log.map(({ kind, text, from, flat, to }) => ({ kind, text, from, read: to - flat, to }))"


async def seen(page: Page, wait: int) -> list[dict[str, Any]]:
    await page.wait_for_timeout(wait)
    return await page.evaluate(SEEN)


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_a_drawn_card_stays_until_its_ok_is_pressed(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        tell(room, {"e": "invcard", "s": s, "card": "TMD_5"})
        await page.wait_for_selector(".reveal")
        await page.wait_for_timeout(3500)
        await page.click(".reveal .rcards")  # a tap on the card is no answer
        await page.wait_for_timeout(400)
        await expect(page.locator(".reveal:not(.out)")).to_have_count(1)
        assert await unfit(page) == []
        assert await on_screen(page, ".reveal .okbtn")
        await page.click(".reveal .okbtn")
        await expect(page.locator(".reveal")).to_have_count(0, timeout=1000)

    play(scene, size=size, motion="no-preference")


def bot_chooses(room: Room) -> None:
    g, s = clean(room)
    other = (s + 1) % g.n
    g.pending, g.cont = {"kind": "choose", "who": other, "opts": [], "why": "deck", "src": None}, ("none",)


# the middle, the corners and the edges of the last OK button, scrolled to as a finger would: nothing lies over it
FREE = """() => {
  const ok = [...document.querySelectorAll(".okbtn")].at(-1);
  ok.scrollIntoView({ block: "nearest" });
  const r = ok.getBoundingClientRect(), over = new Set();
  for (const x of [0.03, 0.25, 0.5, 0.75, 0.97]) for (const y of [0.15, 0.5, 0.85]) {
    const hit = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y);
    if (!ok.contains(hit)) over.add(hit ? hit.outerHTML.slice(0, 80) : "outside the window");
  }
  return [...over];
}"""


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT, TABLET, (667, 375), (360, 640)])
def test_nothing_covers_the_ok_of_long_news(size):
    """The line that says who the table waits for ("… is choosing…") once lay on the button."""

    async def scene(page: Page, room: Room) -> None:
        for wait, words in ((bot_chooses, "is choosing"), (away, "is away")):
            clean(room)
            show(room)
            wait(room)
            lines = [
                f"Dandelion receives {i} purple leads and something else that takes a second line" for i in range(9)
            ]
            for event in ({"e": "invcard", "s": 1, "card": "TDD_1"}, rolled(1, "TMD_38")):
                room._emit({"kind": "move", "seat": 1, "events": [event], "lines": lines})
                await expect(page.locator(".okbtn")).to_have_count(1)
                assert await page.evaluate(FREE) == [], (size, words, event["e"])
                await page.locator(".okbtn").click()
                await expect(page.locator(".okbtn")).to_have_count(0)
                await expect(page.locator(".dock.wait")).to_contain_text(words)  # it is back when all is read
                await expect(page.locator(".dock.wait")).to_be_visible()
            back(room)

    play(scene, size=size)


def happens(room: Room, seat: int, ops: list[Any]) -> None:
    """A step of the table in which `ops` happen to `seat`."""
    g = room.game
    assert g is not None
    real = g.step

    def step(who: int, action: dict[str, Any]) -> list[dict[str, Any]]:
        g.events, g.lines, g.pending, g.cont = [], [], None, None
        g.push(ops, g.ctx(seat))
        g.run()
        return g.events

    g.step = step  # type: ignore[method-assign]
    try:
        room._apply(seat, {})
    finally:
        g.step = real  # type: ignore[method-assign]


async def until(page: Page, done: Callable[[], Any]) -> None:
    for _ in range(100):
        if done():
            return
        await page.wait_for_timeout(50)
    raise AssertionError("it did not come to pass")


def unread(room: Room, member: str | None = None) -> int:
    """How many steps the server still keeps for this player (the host) to read."""
    return len(room._unread.get(member or room.host_id or "", {}))


async def reload(page: Page) -> None:
    await page.reload()
    await page.wait_for_selector(".modal2 .btn.pri, #tbl .tray", state="attached")
    if await page.locator(".modal2 .btn.pri").count():
        await page.click(".modal2 .btn.pri")  # a browser that stored no name is asked for one
    await page.wait_for_selector("#tbl .tray", state="attached")
    await page.wait_for_timeout(300)
    if await page.locator(".rot-box .btn").count():
        await page.click(".rot-box .btn")


def on_top(room: Room, *cards: str) -> None:
    """These cards are drawn next."""
    g = room.game
    assert g is not None
    for c in cards:
        for deck in (g.ffdeck, g.ffdisc, *g.idecks.values(), *g.idisc.values()):
            deck[:] = [x for x in deck if x != c]
        (g.ffdeck if c in C.FATE else g.idecks[C.INV[c]["col"]]).append(c)


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT])
def test_a_reloaded_page_has_the_unread_card_in_front_of_the_battle(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room, dev=[{"id": "XPTC_4", "ch": 2}])
        g = room.game
        deserters = next(i for i, c in C.FATE.items() if any(op[0] == "battle" for op in c["ops"]))
        on_top(room, deserters)
        g.Z[g.region(s)] = {"ff": 1, "mon": []}
        g.turn.update(n=2, acts=["rest", "travel"])
        faces(g, "sword", "shield", "sword", "ritual")
        room._apply(s, {"t": "end"})
        assert g.bt and unread(room)
        await page.wait_for_selector(".okbtn")
        await reload(page)
        battle = page.locator(".v-battle")
        await expect(battle).to_have_count(1)
        await expect(battle).to_be_hidden()
        await page.wait_for_selector(".okbtn")
        assert await page.evaluate(FREE) == []
        await page.click(".okbtn")
        await expect(battle).to_be_visible()
        await until(page, lambda: not unread(room))
        step = room._step
        await page.click(".v-battle .bgo .btn.pri")
        await until(page, lambda: room._step > step)

    play(scene, size=size, motion="no-preference")


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT])
@pytest.mark.parametrize("card", ["TMD_21", "TCD_11"])  # Desperate Search, Through Twisting Streets
def test_cards_revealed_to_choose_from_need_no_ok_also_after_a_reload(card, size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        on_top(room, card)
        room._apply(s, {"t": "act", "r": "investigate"})
        deck = f"{{{C.INV[card]['col']}}}"
        opts = room.game.pending["opts"]
        room._apply(s, {"t": "pick", "i": next(i for i, o in enumerate(opts) if deck in o["label"])})
        choice = page.locator(".v-pick .pickc")
        while room.game.pending["kind"] == "choose":  # the card is read, then it asks for a deck
            step = room._step
            if unread(room):
                await page.click(".okbtn")
            await page.locator(".dock .opt.go").first.click()
            await until(page, lambda was=step: room._step > was)
        assert room.game.pending["kind"] == "cards"
        for again in (False, True):
            if again:
                await reload(page)
            await expect(choice.first).to_be_visible()
            await expect(page.locator(".okbtn")).to_have_count(0)  # the cards are in front of the player
            await until(page, lambda: not unread(room))
        # the one that is picked is known: it does not turn over once more
        await page.evaluate(WATCH)
        step = room._step
        title = await choice.first.locator(".k3ti").inner_text()
        await choice.first.click(position={"x": 60, "y": 150})
        await until(page, lambda: room._step > step)
        await page.wait_for_timeout(500)
        assert not [x for x in await page.evaluate("window.__seen") if "You resolve" in x], title

    play(scene, size=size)


OPENED = {
    "sheet|0": ".v-hero",
    "zoom|XPTC_4|1": ".v-zoom",
    "view|ffd": ".v-pick",
    "mons|red": ".v-pick .mdown",
    "chat": ".drawer",
    "menu": ".menu",
    "rules": ".backdrop",
}


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT])
def test_news_that_holds_up_the_table_is_in_front_and_the_rest_closes_nothing(size):
    """What came of the player's own move, or keeps them from a decision the others wait for, comes to the front. What
    others do does not close a card the player is reading: it waits below."""

    async def scene(page: Page, room: Room) -> None:
        async def press(action: str) -> None:
            await page.evaluate("(a) => document.querySelector(`[data-a='${a}']`).click()", action)

        for i, (panel, sel) in enumerate(OPENED.items()):
            for mine in (True, False):
                g, s = clean(room)
                own(g, "ESC_1")
                g.P[s]["dev"] = [{"id": "XPTC_4", "ch": 1}]
                g.Z["red"]["mon"] = [{"id": "ESC_1", "up": 0}]
                g.ffdisc = g.ffdisc or [g.ffdeck.pop()]
                on_top(room, "BFC_7")
                o = 1 - s
                if not mine or i % 2:  # every second time it is a bot's card, and then the player's turn
                    g.turn, g.pending = g._new_turn(o), {"kind": "turn", "who": o}
                room._step += 1
                show(room)
                if size != OWNER:
                    await page.click("[data-a='tab|map']")
                await press(panel)
                await page.wait_for_selector(sel)
                if mine and i % 2:
                    g.turn, g.pending = g._new_turn(s), {"kind": "turn", "who": s}
                    room._emit({"kind": "move", "seat": o, "events": [{"e": "ffcard", "s": o, "card": "BFC_7"}]})
                else:
                    happens(room, s if mine else o, [("ffcard", 1)])
                await page.wait_for_selector(".okbtn", state="attached")
                await page.wait_for_timeout(250)
                if mine:
                    assert await page.evaluate(FREE) == [], f"{panel} hides the OK"
                else:
                    await expect(page.locator(sel).first).to_be_visible()
                await put_away(page)
                await until(page, lambda: not unread(room))
                await page.keyboard.press("Escape")
                if await page.locator(".drawer").count() and size == OWNER:
                    await press("chat")

    play(scene, size=size)


def test_a_card_opened_over_the_news_gives_way_when_its_player_tries_to_go_on():
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room, gf=[{"id": "GFC_5", "ch": None}], gold=0)
        tell(room, {"e": "ffcard", "s": s, "card": "BFC_7"})
        await page.wait_for_selector(".okbtn")
        await page.click("#tray .gf6")
        step = room._step
        await page.click(USE)
        await expect(page.locator(".reveal.nudge")).to_have_count(1)
        await expect(page.locator(CARD)).to_have_count(0)
        assert await page.evaluate(FREE) == [] and room._step == step
        await page.keyboard.press("Enter")  # the OK has the focus
        await expect(page.locator(".reveal")).to_have_count(0)

    play(scene, size=OWNER)


def test_an_ok_pressed_while_the_connection_drops_is_not_asked_again():
    async def scene(page: Page, room: Room) -> None:
        await page.add_init_script("""(() => { const W = WebSocket; window.__ws = [];
          window.WebSocket = class extends W { constructor(...a) { super(...a); window.__ws.push(this); } }; })()""")
        await page.goto(page.url.split("?")[0] + f"?me={TOKEN}")
        await page.wait_for_timeout(300)
        if await page.locator(".modal2 .btn.pri").count():
            await page.click(".modal2 .btn.pri")
        await page.wait_for_selector("#tbl .tray", state="attached")
        ok = "document.querySelector('.okbtn').click()"
        lost = "const send = ws.send; ws.send = function (m) { if (!m.includes('read')) send.call(this, m); };"
        for drop in (f"ws.close(); {ok};", f"{lost} {ok}; ws.close();"):  # never sent, and sent into the void
            _g, s = clean(room)
            show(room)
            on_top(room, "BFC_7")
            happens(room, s, [("ffcard", 1)])
            clean(room)
            await page.wait_for_selector(".okbtn")
            assert await page.locator(".okbtn").count() == 1
            await page.evaluate("""() => { window.__shown = 0;
              const count = () => (window.__shown += document.querySelectorAll(".reveal:not(.out)").length);
              new MutationObserver(count).observe(document.querySelector("#revealw"), { childList: true }); }""")
            before = await page.evaluate("window.__ws.length")
            await page.evaluate(f"(() => {{ const ws = window.__ws.at(-1); {drop} }})()")
            await page.wait_for_function(
                "(n) => window.__ws.length > n && window.__ws.at(-1).readyState === 1", arg=before
            )
            await until(page, lambda: not unread(room))
            await page.wait_for_timeout(500)
            await expect(page.locator(".okbtn")).to_have_count(0)
            assert await page.evaluate("window.__shown") == 0

    play(scene, size=OWNER)


def test_a_reloaded_page_begins_with_the_first_thing_that_was_not_read():
    async def scene(page: Page, room: Room) -> None:
        _g, s = clean(room)
        show(room)
        drawn = ("BFC_7", "BFC_9", "BFC_28")
        for card in drawn:
            room._step += 1
            room.game.P[1 - s]["gold"] += 1
            line = f'Geralt draws the foul fate card "{C.FATE[card]["title"]}"'
            room.game.lines = [(line, 1 - s)]
            room._narrate()
            room._emit(
                {"kind": "move", "seat": 1 - s, "events": [{"e": "ffcard", "s": 1 - s, "card": card}], "lines": [line]}
            )
        gold = room.game.P[1 - s]["gold"]
        rival = page.locator(f".hero[data-seat='{1 - s}'] .gold b")
        news = page.locator(".reveal:not(.out)")
        for i, card in enumerate(drawn):
            for _ in range(2):  # before and after a reload
                await expect(news).to_contain_text(C.FATE[card]["title"])
                await expect(news.locator(".rlines")).to_contain_text(C.FATE[card]["title"])
                await expect(rival).to_have_text(str(gold - 2 + i))  # the table as it was then
                await expect(news.locator(".todo")).to_have_text(f"{2 - i} more to read" if i < 2 else "")
                if not _:
                    await until(page, lambda n=3 - i: unread(room) == n)
                    await reload(page)
            await news.locator(".okbtn").click()
        await expect(page.locator(".reveal")).to_have_count(0)
        await until(page, lambda: not unread(room))
        await reload(page)
        await expect(page.locator(".reveal")).to_have_count(0)

    play(scene)


# ------------------------------------------------------------------ everybody at their own pace
@contextlib.asynccontextmanager
async def two_players(sizes: tuple[tuple[int, int], tuple[int, int]] = (OWNER, OWNER)) -> AsyncIterator:
    """Two people at a table of two heroes, each with a page: (page, page), room."""
    room = prepare("play", 3, 3, ("triss", "geralt"))
    guest = room.join("e" * 32, "Anna")
    room.seats[1].member_id, room.seats[1].bot, room.seats[1].agent, room.seats[1].name = guest.id, None, None, "Anna"
    async with serving(game_app("witcher", delay_scale=0.0), room, free_port()) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        pages, errors = [], []
        for token, (w, h) in zip((TOKEN, "e" * 32), sizes, strict=True):
            context = await browser.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce")
            page = await context.new_page()
            page.set_default_timeout(PATIENCE)
            page.on("pageerror", lambda e: errors.append(str(e)))
            await page.goto(url.split("?")[0] + f"?me={token}")
            await page.wait_for_selector("#tbl .tray", state="attached")
            if await page.locator(".rot-box .btn").count():
                await page.click(".rot-box .btn")
            pages.append(page)
        expect.set_options(timeout=PATIENCE)
        yield pages, room
        assert not errors
        await browser.close()


@pytest.mark.parametrize("sizes", [(OWNER, OWNER), (PHONE, OWNER), (UPRIGHT, OWNER)], ids=str)
def test_a_slow_reader_holds_up_nobody_and_reads_it_all_in_order(sizes):
    """Anna draws a card at the end of the first player's turn, plays her whole turn and ends it, while the first player
    has not pressed a single OK. Then they read all of it, one after the other, each with the table as it was."""

    async def go() -> None:
        async with two_players(sizes) as ((slow, fast), room):
            g = room.game
            g.stack.clear()
            for p in g.P:
                p.update(dev=[], gf=[], held=[], delayed=False, gold=5)
                for row in p["rows"].values():
                    row.update(ff=0, wd=0, tok=0)
            for z in g.Z.values():
                z.update(ff=0, mon=[])
            anna = room.seats[1].member_id
            on_top(room, "BFC_7")
            g.turn = g._new_turn(0)
            g.turn.update(n=2, acts=["travel", "rest"])
            g.Z[g.region(0)]["ff"] = 1
            g.pending, g.cont = {"kind": "turn", "who": 0}, ("menu",)
            room._step += 1
            show(room)
            if sizes[0] != OWNER:
                await slow.click("[data-a='tab|me']" if sizes[0] == PHONE else "[data-a='tab|map']")
            await slow.click(
                ".big.pri[data-a]"
            )  # the first player ends the turn: a foul fate card, then it is Anna's turn
            await until(slow, lambda: g.active == 1)
            for page in (slow, fast):
                await expect(page.locator(".reveal .rcards")).to_contain_text(C.FATE["BFC_7"]["title"])
            assert await slow.locator(".calls").inner_text() == ""  # nobody waits for them
            assert await fast.locator(".calls").inner_text() == "Your turn: the others wait"
            await fast.click(".okbtn")
            await until(fast, lambda: not unread(room, anna))
            assert unread(room) == 1
            # Anna plays: gold for her song, a rest, and a monster comes at the end of her turn
            g.war = next(i for i in range(5) if D.WAR_TRACK[(i + 1) % 5] == "bronze")
            for zone in g.Z.values():
                zone.update(ff=0, mon=[])
            for row in ("rest", "special"):
                before = g.turn["n"]
                await fast.click(f'#tray .arow5.go[data-key="ar-{row}"]')
                await until(fast, lambda was=before: g.turn["n"] > was or g.pending["kind"] != "turn")
                while g.pending["kind"] != "turn":
                    room._apply(1, g.legal_actions(1)[0])
            await fast.click(".big.pri[data-a]")
            await until(fast, lambda: g.active == 0)  # the turn went round while the first player was still reading
            monsters = ".zone4.look"
            await expect(fast.locator(monsters)).to_have_count(1)
            card = slow.locator(".reveal:not(.out)")
            await expect(card).to_contain_text(C.FATE["BFC_7"]["title"])  # nothing was replaced or put away
            await expect(slow.locator("#hdr .who .t")).to_have_text("Geralt's turn")  # the table as of what was read
            assert await slow.locator(monsters).count() == 0
            assert await slow.locator(".log, #stream").count() == 0
            await expect(card.locator(".calls")).to_have_text("Your turn: the others wait")
            n = unread(room)
            assert n >= 2 and await card.locator(".todo").inner_text() == f"{n - 1} more to read"
            assert await slow.evaluate(FREE) == [] and await unfit(slow) == []
            order = []
            for _ in range(n):
                order.append(await card.inner_text())
                await card.locator(".okbtn").click()
                await slow.wait_for_timeout(500)
            assert C.FATE["BFC_7"]["title"] in order[0] and "bronze monster" in order[-1]
            await expect(slow.locator(".reveal, .bres")).to_have_count(0)
            await until(slow, lambda: not unread(room))
            await expect(slow.locator("#hdr .who .t")).to_have_text("Your turn")
            await expect(slow.locator(monsters)).to_have_count(1)
            assert await slow.locator(".arow5.go").count()

    asyncio.run(go())


def test_the_log_the_chat_and_who_is_here_while_a_player_is_behind():
    async def go() -> None:
        async with two_players() as ((slow, fast), room):
            _g, s = clean(room)
            show(room)
            tell(room, {"e": "ffcard", "s": 1, "card": "BFC_7"})
            await slow.click("#b3")
            room._step += 1
            room.game.lines = [("Geralt does what comes later", 1)]
            room._narrate()
            tell(room, {"e": "invcard", "s": 1, "card": "TMD_5"})
            room.handle(room.seats[1].member_id, {"type": "chat", "text": "Take your time"})
            await expect(slow.locator(".msg")).to_have_text("AnnaTake your time")
            await expect(slow.locator("#stream")).not_to_contain_text("comes later")
            await fast.close()
            await expect(slow.locator(f".hero[data-seat='{1 - s}'] .away")).to_have_count(1)
            await expect(slow.locator(".reveal:not(.out)")).to_contain_text(C.FATE["BFC_7"]["title"])
            await slow.click(".okbtn")
            await expect(slow.locator("#stream")).to_contain_text("comes later")
            await expect(slow.locator(".reveal:not(.out)")).to_contain_text(C.INV["TMD_5"]["title"])
            await expect(slow.locator(f".hero[data-seat='{1 - s}'] .away")).to_have_count(1)

    asyncio.run(go())


def test_the_outcome_goes_by_itself_for_who_pressed_resolve_and_waits_for_the_others():
    async def go() -> None:
        async with two_players() as ((mine, theirs), room):
            for quick in (False, True):
                g, _s = clean(room)
                g.P[0]["dev"] = [{"id": "XPTC_4", "ch": 3}]
                faces(g, "sword", "shield", "sword", "ritual")
                resolve(room, C.INV["TMD_37"]["ops"], 0, card="TMD_37")
                if g.pending["kind"] == "btstart":
                    room._apply(0, {"t": "bgo"})
                await mine.click(".v-battle .bgo .btn.pri:not([data-a*=bundo])")
                await mine.wait_for_selector(".bres.fought")
                assert await mine.locator(".okbtn").count() == 0
                if quick:
                    await mine.click(".bres.fought")  # a tap puts it away at once
                    await expect(mine.locator(".bres")).to_have_count(0, timeout=1000)
                else:
                    await mine.wait_for_timeout(2000)
                    await expect(mine.locator(".bres:not(.out)")).to_have_count(1)
                    if g.pending["kind"] != "turn":
                        await expect(
                            mine.locator(".dock:not(.wait)").first
                        ).to_be_hidden()  # what it asks comes after it
                    await expect(mine.locator(".bres")).to_have_count(0, timeout=2500)
                await until(mine, lambda: not unread(room))
                await expect(theirs.locator(".bres.fought .okbtn")).to_have_count(1)
                assert unread(room, room.seats[1].member_id) == 1
                await put_away(theirs)

    asyncio.run(go())


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT, (360, 640)])
def test_a_card_and_the_dice_it_asks_for_share_one_window(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        lines = [f"Triss receives {i} purple leads and something else that takes a second line" for i in range(6)]
        for card, what in (("TMD_38", rolled(s, "TMD_38")), ("TCD_2", None)):
            events = [{"e": "invcard", "s": s, "card": card}]
            if what:
                events.append(what)
            else:
                enemy = {"att": 3, "def": 3, "sp": 0}
                dice = [{"s": "b", "f": "sword"}] * 3
                res = {"sw": 3, "sh": 0, "sp": 0, "sign": 0, "dg": 0}
                events += [
                    {"e": "battle", "s": s, "enemy": enemy, "title": "Monster On the Loose", "card": card, "by": None},
                    {"e": "broll", "s": s, "dice": dice},
                    {"e": "bresult", "s": s, "res": res, "won": 1},
                ]
            room._emit({"kind": "move", "seat": s, "events": events, "lines": lines})
            await expect(page.locator(".bres.faced .bface .k3ti")).to_have_text(C.INV[card]["title"])
            assert await page.locator(".bres .dcell").count() and await page.locator(".reveal").count() == 0
            assert await unfit(page) == [] and await page.evaluate(FREE) == []
            await page.click(".okbtn")
            await expect(page.locator(".reveal, .bres")).to_have_count(0)

    play(scene, size=size)


HEAD = """[...document.querySelectorAll("#hdr > :is(.who, .pips, .btn)")].map((e) => e.getBoundingClientRect())
  .filter((r) => r.width).map((r) => [r.x, r.y, r.width])"""


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT, (667, 375), (360, 640)])
def test_the_war_track_and_your_good_fortune_card_are_notes_until_you_act(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        await page.evaluate("document.fonts.ready.then(() => 0)")
        head = await page.evaluate(HEAD)
        war = ["The war track advances to a foul fate token", "A foul fate token appears in the red region"]
        event = {"kind": "move", "seat": 1 - s, "events": [{"e": "war", "pos": 1}], "lines": war}
        room._emit(event)
        room._emit({"kind": "move", "seat": s, "events": [{"e": "gfdraw", "s": s, "card": "GFC_5"}], "lines": []})
        notes = page.locator(".note")
        await expect(notes).to_have_count(2)
        assert await page.evaluate(HEAD) == head  # they take only what is free there
        assert await notes.first.text_content() == "War track: foul fate token in the red region"
        assert C.GOOD["GFC_5"]["title"] in (await notes.last.text_content() or "")
        assert await page.locator(".okbtn").count() == 0 and await unfit(page) == []
        await until(page, lambda: not unread(room))
        room._emit(event)
        await page.wait_for_timeout(3500)
        await expect(notes).to_have_count(2)  # where the war track stands now is said once
        await notes.last.click()
        await expect(page.locator(".v-zoom .k3ti")).to_have_text(C.GOOD["GFC_5"]["title"])
        await page.keyboard.press("Escape")
        if size in (PHONE, (667, 375)):
            await page.click("[data-a='tab|me']")
        await page.click('#tray .arow5.go[data-key="ar-rest"]')
        await expect(notes).to_have_count(0)
        # a monster that comes is news
        tell(room, {"e": "war", "pos": 2}, {"e": "mon_in", "reg": "red", "tier": "bronze", "up": 0, "card": None})
        await expect(page.locator(".reveal.story .okbtn")).to_have_count(1)
        await expect(notes).to_have_count(0)

    play(scene, size=size)


@pytest.mark.parametrize("size", [PHONE, UPRIGHT])
def test_news_waits_while_the_log_covers_a_phone_and_the_map_tab_says_so(size):
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        g.turn, g.pending = g._new_turn(1 - s), {"kind": "turn", "who": 1 - s}
        show(room)
        await page.click("[data-a='tab|log']")
        await page.fill("#chatin", "One mo")
        room._emit({"kind": "move", "seat": 1 - s, "events": [{"e": "ffcard", "s": 1 - s, "card": "BFC_7"}]})
        await expect(page.locator("[data-a='tab|map'].need")).to_have_count(1)
        await expect(page.locator(".reveal")).to_be_hidden()
        assert await page.input_value("#chatin") == "One mo"
        await page.click("[data-a='tab|map']")
        await expect(page.locator(".reveal")).to_be_visible()

    play(scene, size=size)


def full_moon(room: Room) -> None:
    """Full Moon makes the player fight the monster of their region, with a card to play."""
    g, s = clean(room)
    own(g, "ESC_1")
    g.Z[g.region(s)] = {"ff": 0, "mon": [{"id": "ESC_1", "up": 1}]}
    g.P[s]["dev"] = [{"id": "XPTC_4", "ch": 1}]
    moon = next(i for i, c in C.FATE.items() if c["title"] == "Full Moon")
    for deck in (g.ffdeck, g.ffdisc):
        deck[:] = [c for c in deck if c != moon]
    g.ffdeck.append(moon)
    faces(g, "sword", "shield", "sword", "ritual")
    resolve(room, [("ffcard", 1)], s)


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_the_card_that_brings_a_battle_is_read_before_it_and_named_in_it(size):
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        full_moon(room)
        await expect(page.locator(".reveal .rcards")).to_contain_text("Full Moon")
        await page.wait_for_timeout(3000)
        await expect(page.locator(".v-battle")).to_be_hidden()
        await page.click(".reveal .okbtn")
        await page.wait_for_selector(".v-battle", state="visible", timeout=1000)
        await expect(page.locator(".v-battle .mh .why b")).to_have_text("Full Moon")
        assert await unfit(page) == []
        assert await on_screen(page, ".v-battle .mh .why b")
        await page.click(".v-battle .mh .why b")  # and can be read again
        await expect(page.locator(".v-zoom .k3ti")).to_have_text("Full Moon")
        await page.keyboard.press("Escape")

    play(scene, size=size, motion="no-preference")


@pytest.mark.parametrize("size", [DESKTOP, UPRIGHT])
def test_the_last_fight_is_seen_before_the_end_of_the_game(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        g = room.game
        own(g, "ESC_8")
        g.Z[g.region(s)] = {"ff": 0, "mon": [{"id": "ESC_8", "up": 0}]}
        g.turn.update(n=2, acts=["travel", "rest"])
        g.final_by, g.final_left = 1 - s, []
        room._apply(s, {"t": "end"})
        assert g.over
        await expect(page.locator(".bres")).to_contain_text("Cockatrice")
        await page.wait_for_timeout(3000)
        await expect(page.locator(".v-over")).to_be_hidden()
        assert await on_screen(page, ".bres .okbtn")
        await put_away(page)
        await expect(page.locator(".v-over")).to_be_visible(timeout=2000)

    play(scene, size=size, motion="no-preference")


@pytest.mark.parametrize("size", [DESKTOP, UPRIGHT])
def test_clicking_through_cards_and_results_brings_the_question_at_once(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        g = room.game
        g.events = [{"e": "ffcard", "s": s, "card": "BFC_7"}, rolled(s, "XPGC_1"), {"e": "final", "s": s}]
        resolve(room, [("fate", 1, False)], s)
        for sel in (".reveal", ".bres"):
            await page.click(f"{sel}:not(.out) .okbtn")
        await expect(page.locator(".dock .opt.go").first).to_be_visible(timeout=2500)  # after "Final round!"
        # the turn goes on while something is still unread: it is read first, then nothing is left hidden
        full_moon(room)
        await page.wait_for_selector(".reveal")
        seat_with(room)
        await put_away(page)
        await expect(page.locator("#modal.wait, #dockw.wait")).to_have_count(0)

    play(scene, size=size, motion="no-preference")


def test_a_dialog_the_player_opens_is_not_held_back_with_the_question():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        full_moon(room)
        await page.wait_for_selector(".reveal")
        await expect(page.locator(".v-battle")).to_be_hidden()
        await page.click(".hero.me .av", position={"x": 5, "y": 5})
        await expect(page.locator(".v-hero")).to_be_visible()

    play(scene, motion="no-preference")


@pytest.mark.parametrize("size", [(667, 375), PHONE, (740, 360), (375, 667), (360, 640), UPRIGHT, TABLET, (800, 600)])
def test_a_question_leaves_in_view_what_it_asks_about(size):
    async def scene(page: Page, room: Room) -> None:
        for ask in (which_region, obstacles, region_taken, where_to):
            seat_with(room)
            room._step += 1
            ask(room)
            await page.wait_for_timeout(500)
            await put_away(page)
            await page.wait_for_selector(".dock:not(.wait)")
            await page.wait_for_timeout(300)
            assert await unfit(page) == [], ask.__name__
        # a zone itself answers, and so does the last button
        seat_with(room)
        room._step += 1
        which_region(room)
        await put_away(page)
        await page.wait_for_selector(".zone4.go")
        assert await on_screen(page, ".dock .opt.go") and await on_screen(page, ".zone4.go")
        await page.locator(".zone4.go").last.click()
        await expect(page.locator(".dock:not(.wait)")).to_have_count(0)

    play(scene, size=size)


# what covers the board, or lies outside the window: nothing may, when the player looks at the map
COVERED = """() => {
  const r = document.querySelector(".bscale").getBoundingClientRect(), out = [];
  const inside = r.left > -1 && r.top > -1 && r.right < innerWidth + 1 && r.bottom < innerHeight + 1;
  if (!inside) out.push(`the board leaves the window: ${JSON.stringify(r)}`);
  for (let i = 1; i < 12; i++) for (let j = 1; j < 9; j++) {
    const e = document.elementFromPoint(r.left + (r.width * i) / 12, r.top + (r.height * j) / 9);
    if (!e?.closest(".board")) out.push(`${i}/12 ${j}/9: ${e?.className}`);
  }
  return out; }"""


async def ask_again(page: Page, room: Room, game: Game, number: int) -> None:
    """The table shows this position, seen by the player who is asked (`number`: a round of its own, to know it by)."""
    put(room, game, number)
    await expect(page.locator("#hdr .who .s")).to_contain_text(f"round {number}")


def test_every_question_the_engine_writes_is_among_those_tried_here():
    found, _ = collect()
    assert named() <= {why for _, why, _ in found}
    asks = {"battle", "btstart", "cards", "choose", "colour", "count", "dice", "move", "region", "row", "trade"}
    assert {kind for kind, _, _ in found} == asks


@pytest.mark.parametrize("size", [DESKTOP, (667, 375), (360, 640)])
def test_every_question_can_be_put_aside_to_look_at_the_whole_map(size):
    """Whatever a card or the turn asks: one button shows the whole board, the monsters of a region can be opened there,
    and one button brings the same question back."""

    async def scene(page: Page, room: Room) -> None:
        found, _ = collect()
        press = "(sel) => document.querySelector(sel).click()"  # `on_screen` tells whether a player could
        question = page.locator("#dockw .dock:not(.wait):not(.pill), #modal .modal")
        for i, (key, game) in enumerate(found.items()):
            await ask_again(page, room, game, 1000 + i)
            await question.first.wait_for()
            if key[0] == "count":  # what was chosen so far is kept
                await page.evaluate(press, "[data-a='cnt|1']")
            before = await question.all_inner_texts()
            tab = await page.get_attribute("#tbl", "data-tab")
            look = "[data-a=away]" if await page.locator("[data-a=away]").count() else "[data-a=aside]"
            assert await on_screen(page, look), key
            await page.evaluate(press, look)
            await expect(question, str(key)).to_have_count(0)
            assert await page.evaluate(COVERED) == [], key
            assert await unfit(page) == [], key
            assert await page.locator(".zone4.go").count() == 0, key  # a region's monsters are read, not chosen
            await page.evaluate(press, ".zone4.look")
            await expect(page.locator(".v-pick :is(.monc, .mdown)").first).to_be_visible()
            await page.keyboard.press("Escape")
            await expect(page.locator("#modal .modal")).to_have_count(0)
            back = "[data-a=awayback], [data-a=asideback]"
            assert await on_screen(page, back), key
            await page.evaluate(press, back)
            await question.first.wait_for()
            assert await question.all_inner_texts() == before, key
            assert await page.get_attribute("#tbl", "data-tab") == tab, key
            assert room.game.pending["kind"] == key[0], key

    play(scene, size=size, heroes=HEROES)


@pytest.mark.parametrize("size", [DESKTOP, (667, 375), (360, 640)])
def test_the_way_back_to_the_battle_is_never_covered(size):
    async def scene(page: Page, room: Room) -> None:
        for ops in ([("hurt", 1, 0, False)], [("rfate", "any", 1)]):
            next_turn(room)
            signs("sword", "shield", "shield", "sign")(room)
            room._step += 1
            resolve(room, ops, room.game.bt["who"], card="TCD_2")
            await page.click(".v-battle [data-a=aside]")
            await page.wait_for_selector("[data-a=asideback]")
            await page.wait_for_timeout(200)
            assert await unfit(page) == []
            assert await on_screen(page, "[data-a=asideback]")
            await page.click("[data-a=asideback]")
            await expect(page.locator(".v-battle")).to_be_visible()

    play(scene, size=size, heroes=("geralt", "triss"))


def test_only_cards_that_take_markers_show_places_for_them():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        marks = await page.evaluate("""async () => {
          const at = performance.getEntriesByType("resource").map((e) => e.name).find((n) => n.endsWith("/cards.js"));
          const { cardFace } = await import(at);
          const cards = await (await fetch(location.pathname.replace(/\\/r\\/.*/, "/api/config"))).json();
          const box = document.createElement("div");
          const count = (id) => ((box.innerHTML = cardFace(id, { ch: 0 })), box.querySelectorAll(".k3mk .mrk").length);
          const kinds = ["dev", "companion", "inv"];
          return Object.entries(cards.cards).filter(([, c]) => kinds.includes(c.kind))
            .map(([id, c]) => [id, count(id), c.kind === "dev" ? (c.chargeable ? 3 : 0) : c.marks || 0]); }""")
        assert len(marks) > 100 and [m for m in marks if m[1] != m[2]] == []

    play(scene)


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_words_typed_survive_a_question(size):
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        open_log = "#b3" if size == DESKTOP else "[data-a='tab|log']"
        await page.click(open_log)
        await page.fill("#chatin", "Two reds for a blue?")
        room._step += 1
        offered(room)
        await page.wait_for_selector(".dock .btn.pri")
        if size != DESKTOP:
            await expect(page.locator("#chatin")).to_have_count(0)
            await page.click(open_log)
        await expect(page.locator("#chatin")).to_have_value("Two reds for a blue?")
        await page.press("#chatin", "Enter")
        await expect(page.locator(".msg.me")).to_contain_text("Two reds for a blue?")
        await expect(page.locator("#chatin")).to_have_value("")
        # a new name half typed
        next_turn(room)
        for _ in range(2):
            await page.evaluate("document.querySelector('[data-a=menu]').click()")
            await page.click("[data-a=rename]")
            if _ == 0:
                await page.fill("#newname", "Dandeli")
                offered(room)
                await expect(page.locator("#newname")).to_have_count(0)
        await expect(page.locator("#newname")).to_have_value("Dandeli")

    play(scene, size=size)


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_a_card_that_was_resolved_can_be_read_again(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        g = room.game
        for pile in (*g.idecks.values(), *g.idisc.values()):
            pile[:] = [c for c in pile if c != "TCD_24"]
        g.idecks["r"].append("TCD_24")  # a card that is not kept
        resolve(room, [("inv", "r", 1, 0)], s)
        room._narrate()
        await page.wait_for_selector(".okbtn")
        await put_away(page)
        await expect(page.locator(".reveal, .bres")).to_have_count(0)
        if size != DESKTOP:
            await page.click("[data-a='tab|map']")
        await page.locator(".pile4.inv[data-a='view|r']").click()
        await expect(page.locator(".v-pile .k3ti").first).to_have_text(C.INV["TCD_24"]["title"])
        assert await unfit(page) == []
        await page.click(".piles [data-a='view|ffd']")
        await expect(page.locator(".piles .on")).to_contain_text("Foul fate")
        await page.keyboard.press("Escape")
        await page.click("#b3" if size == DESKTOP else "[data-a='tab|log']")
        await page.locator(".le[data-a]").last.click()
        await expect(page.locator(".v-zoom .k3ti")).to_have_text(C.INV["TCD_24"]["title"])
        await page.keyboard.press("Escape")
        # the log goes back to its first line
        assert await page.evaluate("""() => { const f = document.getElementById("stream"); f.scrollTop = 0;
          return f.scrollHeight > f.clientHeight
            && f.firstChild.getBoundingClientRect().top >= f.getBoundingClientRect().top; }""")

    play(scene, size=size)


def test_a_foul_fate_token_that_comes_to_the_sheet_says_why():
    async def scene(page: Page, room: Room) -> None:
        seat_with(room)
        region_taken(room)
        await expect(page.locator(".dock .srcc")).to_have_text("The war track advances")
        await expect(page.locator(".dock .sub2")).to_contain_text("Your region already has a foul fate token")
        s = next_turn(room)
        card = next(i for i, c in C.FATE.items() if c["title"] == "War at Your Doorstep")
        room.game.Z[room.game.region(s)]["ff"], room.game.war = 1, 1
        resolve(room, C.FATE[card]["ops"], s, card=card)
        await expect(page.locator(".dock .srcc")).to_have_text("War at Your Doorstep")
        await expect(page.locator(".dock .sub2")).to_contain_text("The war track advances. Your region already has")

    play(scene)


# ------------------------------------------------------------------ hints: what an icon is, what an action does
HINT = "#hint"
INSIDE = """() => {
  const h = document.getElementById("hint"), r = h.getBoundingClientRect();
  const whole = h.scrollWidth <= h.clientWidth && h.scrollHeight <= h.clientHeight;
  return whole && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
}"""


def two_quests(room: Room) -> int:
    _g, s = clean(room)
    room._step += 1
    resolve(room, [("quest_cards",)], s, deck="c")
    return s


FAR = """async (shots) => {
  const [a, b] = await Promise.all(shots.map(async (png) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const pen = new OffscreenCanvas(img.width, img.height).getContext("2d");
    pen.drawImage(img, 0, 0);
    return pen.getImageData(0, 0, img.width, img.height).data;
  }));
  return a.reduce((far, v, i) => Math.max(far, Math.abs(v - b[i])), 0);
}"""


def test_what_sticks_out_of_a_card_keeps_its_colours_under_the_mouse():
    """The shadow of the card on the right once fell on the VP of the left one as soon as that one was moved."""

    async def scene(page: Page, room: Room) -> None:
        two_quests(room)
        await expect(page.locator(".v-pick .pickc")).to_have_count(2)
        await page.evaluate("document.fonts.ready")
        for i in range(2):
            await page.locator(".pickc").nth(i).hover(position={"x": 100, "y": 60})
            await page.wait_for_timeout(150)
            r = await page.locator(".pickc .k3vp").nth(i).bounding_box()
            assert r  # its number and the metal around it, without the corners where the table shows through
            r = {
                "x": r["x"] + r["width"] * 0.35,
                "y": r["y"] + 10,
                "width": r["width"] * 0.55,
                "height": r["height"] - 20,
            }
            beside = await page.screenshot(clip=r)
            await page.evaluate("(i) => (document.querySelectorAll('.pickc')[i].style.visibility = 'hidden')", 1 - i)
            alone = await page.screenshot(clip=r)
            far = await page.evaluate(FAR, [base64.b64encode(x).decode() for x in (beside, alone)])
            assert far <= 4, f"card {i} is {far} darker beside the other one"
            await page.evaluate("(i) => (document.querySelectorAll('.pickc')[i].style.visibility = '')", 1 - i)

    play(scene)


# every drawing with a hint on the page and on all cards and enemies, the dice, and the (i) of each hero
ALL_HINTS = """async ([cards, enemies, heroes, rows]) => {
  const files = performance.getEntriesByType("resource").map((e) => e.name);
  const at = (f) => import(files.find((n) => n.endsWith(f)));
  const { hintOf, FACES } = await at("/hints.js");
  const { cardFace, enemyFace } = await at("/cards.js");
  const { faceHint } = await at("/art.js");
  const { ICONS } = await at("/text.js");
  const box = document.createElement("div");
  box.innerHTML = [...cards.map((c) => cardFace(c, { ch: 1 })), ...enemies.map((c) => enemyFace(c))].join("");
  const drawn = [...document.querySelectorAll("[data-h]"), ...box.querySelectorAll("[data-h]")];
  const keys = new Set([...Object.keys(ICONS), ...drawn.map((e) => e.dataset.h)]);
  for (const f of Object.keys(FACES)) keys.add(faceHint(f));
  for (const h of heroes) for (const r of rows) keys.add(`act.${r}.${h}`);
  const good = (h) => h?.name && h.text && !/undefined|null|NaN/.test(JSON.stringify(h));
  return { keys: [...keys], bad: [...keys].filter((k) => !good(hintOf(k))), faces: FACES };
}"""


def test_every_icon_has_its_words():
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        g.P[s]["rows"]["travel"].update(ff=1, wd=1)
        g.P[s]["rows"]["rest"].update(tok=1)
        show(room)
        await page.wait_for_timeout(200)
        enemies = [i for i, c in catalogue()["cards"].items() if c["kind"] == "monster" or c.get("enemy")]
        got = await page.evaluate(ALL_HINTS, [list(C.ALL), enemies, list(D.HEROES), list(D.ROWS)])
        assert not got["bad"], got["bad"]
        assert {"col.ff", "tok", "war", "need.att", "need.def", "need.sp", "visit", "hunt", "at.Novigrad"} <= set(
            got["keys"]
        )
        for face, res in D.FACE_RES.items():
            assert sorted(got["faces"][face].split()) == sorted(k for k, n in res.items() for _ in range(n)), face

    play(scene)


def test_a_monster_lying_face_down_is_shown_as_its_token():
    """In the dialog of a region and among the obstacles of a question: the back of its kind, its words in the hint."""

    async def scene(page: Page, room: Room) -> None:
        monsters(room)
        await page.click("[data-a='mons|gray']")
        await expect(page.locator(".v-pick .mdown .mback")).to_have_count(3)
        assert "face down" not in (await page.locator(".v-pick").inner_text()).lower()
        for tier in D.TIERS:
            await page.hover(f".v-pick [data-h='back.{tier}'] >> nth=0")
            await expect(page.locator("#hint")).to_contain_text(f"A {tier} monster")
            await expect(page.locator("#hint")).to_contain_text("until a hero fights it")
        await page.keyboard.press("Escape")
        which_kind(room)
        await expect(page.locator(".dock .opts.backs .opt.go > .mback")).to_have_count(3)
        obstacles(room)
        await expect(page.locator(".dock .foes .opt.go > .mback")).to_have_count(1)
        assert await page.locator(".dock .foes .mback").get_attribute("aria-label") == "A bronze monster, face down"

    play(scene)


@pytest.mark.parametrize("size", [(1440, 900), (844, 390), (390, 844)])
def test_the_i_beside_an_action_tells_and_never_acts(size):
    async def scene(page: Page, room: Room) -> None:
        clean(room)
        show(room)
        g = room.game
        if size[0] == 844:
            await page.click("[data-a='tab|me']")
        for row, name in zip(D.ROWS, ("Travel", "Investigate", "Develop", "Prepare", "Rest"), strict=True):
            one = page.locator(f'#tray .arow5[data-key="ar-{row}"] .info')
            await one.scroll_into_view_if_needed()
            await page.mouse.move(2, 2)
            await one.hover()
            await expect(page.locator(f"{HINT} b").first).to_have_text(name)
            assert await page.evaluate(INSIDE), (size, name)
            await one.click()
            await page.wait_for_timeout(60)
            assert g.turn["n"] == 0 and g.pending["kind"] == "turn", f"the (i) of {name} acts"
        await page.mouse.move(2, 2)
        await expect(page.locator(HINT)).to_have_count(0)
        # the keyboard reads it as well, and Enter on it does nothing else
        await page.keyboard.press("Tab")
        await page.evaluate("""document.querySelector('#tray [data-key="ar-travel"]').focus()""")
        await page.keyboard.press("Tab")
        await expect(page.locator(f"{HINT} b").first).to_have_text("Travel")
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(100)
        assert g.turn["n"] == 0
        await page.keyboard.press("Tab")
        await expect(page.locator(HINT)).to_have_count(0)

    play(scene, size=size)


def test_a_hint_goes_with_what_it_is_about():
    async def scene(page: Page, room: Room) -> None:
        eye = ".v-zoom [data-h=sp]"
        s = seat_with(room, dev=[{"id": "XPGC_4", "ch": 0}])

        async def read() -> None:
            await page.click("#tray .dvs", position={"x": 20, "y": 20})
            await page.locator(eye).hover()
            await expect(page.locator(f"{HINT} b").first).to_have_text("Ritual")
            await expect(page.locator(HINT)).to_contain_text("one of the faces of the dice")
            assert await page.evaluate(INSIDE)

        # the browser's own tooltip never lies over it
        await read()
        assert await page.locator(eye).evaluate("(e) => !e.closest('[title]')")
        # the card closes; the mouse has not moved: nothing pops up from what lies under it
        await page.keyboard.press("Escape")
        await expect(page.locator(HINT)).to_have_count(0)
        await page.wait_for_timeout(400)
        assert await page.locator(HINT).count() == 0
        # a question takes the card away
        await read()
        two_quests(room)
        await expect(page.locator(".v-pick .pickc")).to_have_count(2)
        await expect(page.locator(HINT)).to_have_count(0)
        # the icon itself goes with the next state
        clean(room)
        room.game.P[s]["rows"]["travel"]["ff"] = 1
        room._step += 1
        show(room)
        token = page.locator('#tray [data-key="ar-travel"] svg[data-h=ff]')
        await token.hover()
        await expect(page.locator(f"{HINT} b").first).to_have_text("Foul fate token")
        clean(room)
        show(room)
        await expect(token).to_have_count(0)
        await expect(page.locator(HINT)).to_have_count(0)

    play(scene, heroes=("geralt", "triss"))


@pytest.mark.parametrize("size", [OWNER, (844, 390), (390, 844)])
def test_the_sign_of_a_delayed_hero_says_what_it_costs(size):
    """The zZz on the map, on the player card and on the sheets, the button in place of an action, the news of it."""

    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room, delayed=True)
        g = room.game
        hint = page.locator(HINT)

        async def reads(sel: str, *words: str) -> None:
            await page.mouse.move(2, 2)
            await page.locator(sel).first.hover()
            for w in words:
                await expect(hint).to_contain_text(w)
            assert await page.evaluate(INSIDE), sel

        tabs = size != OWNER
        if tabs:
            await page.click("[data-a='tab|map']")
        mine = ("You are delayed", "The next action of this turn is lost", "Get up", "quests, trades and cards")
        await reads('#heroes [data-hero="triss"] .zz', *mine)
        if tabs:
            await page.click("[data-a='tab|players']")
        await reads(".hero.me .av .zz", *mine)
        await page.click(".hero.me .av")
        await reads(".v-hero .late", *mine)
        await expect(page.locator(".v-hero .late")).to_contain_text("loses the next action")
        await page.keyboard.press("Escape")
        if tabs:
            await page.click(f"[data-a='tab|{'me' if size[0] > size[1] else 'map'}']")
        await reads("#tray .sport .zz", *mine)
        up = page.locator("#tray .big")
        await expect(up).to_contain_text("You are delayed: it costs this action")
        assert await page.locator("#tray .arow5.go").count() == 0 and await on_screen(page, "#tray .big")
        await up.click()
        await expect(page.locator("#tray .sport .zz, .hero.me .zz, #heroes .zz")).to_have_count(0)
        assert not g.P[s]["delayed"] and g.turn["n"] == 1
        # it happens again, after both actions: the words are about the next turn, and a rival reads them as well
        g.turn.update(n=2, acts=["travel", "rest"])
        room._step += 1
        resolve(room, [("delay",)], s)
        await expect(page.locator(".toast")).to_contain_text("You are delayed: you lose your next action")
        assert any("loses the next action" in t for t, _ in g.lines)
        await reads("#tray .sport .zz", "The first action of your next turn is lost")

    play(scene, size=size)


def test_a_question_says_what_delayed_means():
    async def scene(page: Page, room: Room) -> None:
        s = next_turn(room)
        resolve(room, C.INV["TCD_3"]["ops"], s, card="TCD_3")  # Landslide!: a wound, or become delayed
        word = page.locator(".dock .opt .kw")
        await expect(word).to_have_text("delayed")
        await word.hover()
        await expect(page.locator(HINT)).to_contain_text("A delayed hero loses the next action")
        await word.click()  # the word is part of the option: a click picks it
        await expect(page.locator(".dock")).to_have_count(0)
        assert room.game.P[s]["delayed"]

    play(scene)


@pytest.mark.parametrize(("card", "kind", "dice"), [("XPGC_8", "battle", (0, 1, 2)), ("XPGC_13", "hero", (3, 4, 5))])
def test_each_reroll_potion_offers_its_own_dice(card, kind, dice):
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        g.P[s]["dev"] = [{"id": card, "ch": 1}]
        faces(g, "blank", "sword", "shield", "sign", "dodge", "ritual")
        resolve(room, C.INV["TCD_2"]["ops"], s, card="TCD_2")
        await page.click(".v-battle .opt.go .btn")  # drunk before the roll
        again = page.locator(".v-battle .opt.go", has_text=C.DEV[card]["title"])
        if g.pending["kind"] == "btstart":
            await page.click(".v-battle .bgo .btn")
        await expect(again).to_contain_text(f"Reroll any of the {kind} dice once")
        await again.locator(".btn").click()
        await expect(page.get_by_text(f"Click the {kind} dice to roll again")).to_be_visible()
        ids = await page.locator(".v-battle .pickable").evaluate_all("(l) => l.map((e) => e.id)")
        assert ids == [f"die-{i}" for i in dice]
        for i in dice[:2]:
            await page.click(f"#die-{i}")
        await page.click("[data-a=rrgo]")
        await expect(page.locator(".v-battle .pickable")).to_have_count(0)
        assert any(f"rerolls 2 {kind} dice" in t for t, _ in g.lines)

    play(scene, size=OWNER, heroes=("geralt", "triss"))


async def middle(page: Page, sel: str) -> tuple[float, float]:
    one = page.locator(sel).first
    await one.evaluate("(e) => e.scrollIntoView({ block: 'nearest', inline: 'nearest' })")
    r = await one.bounding_box()
    assert r
    return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2


async def hold(page: Page, sel: str, ms: int = 700) -> None:
    """A finger rests on it for a while and goes away."""
    x, y = await middle(page, sel)
    cdp = await page.context.new_cdp_session(page)
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    await page.wait_for_timeout(ms)
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


@pytest.mark.parametrize("size", [(844, 390), (390, 844)])
def test_a_finger_reads_an_icon_without_using_what_it_lies_on(size):
    async def scene(page: Page, room: Room) -> None:
        g = room.game
        tap = page.touchscreen.tap
        name = page.locator(f"{HINT} b").first
        s = seat_with(room, dev=[{"id": "XPGC_4", "ch": 0}])
        if size[0] == 844:
            await tap(*await middle(page, "[data-a='tab|me']"))
        # an action row: the (i) by a tap, the spaces by holding; neither acts
        await tap(*await middle(page, '#tray [data-key="ar-rest"] .info'))
        await expect(name).to_have_text("Rest")
        assert await page.evaluate(INSIDE)
        await tap(*await middle(page, '#tray [data-key="ar-rest"] .an'))  # this tap only puts it away
        await expect(page.locator(HINT)).to_have_count(0)
        await hold(page, '#tray [data-key="ar-travel"] .sp.ff')
        await expect(name).to_have_text("Space for foul fate")
        await page.wait_for_timeout(100)
        assert g.turn["n"] == 0
        await tap(5, 5)
        # a card in large: a tap on (or just beside) an icon reads it, the card stays open
        await tap(*await middle(page, "#tray .dvs"))
        await expect(page.locator(CARD)).to_have_count(1)
        x, y = await middle(page, ".v-zoom [data-h=sp]")
        for dy in (0, 17):
            await page.wait_for_timeout(150)
            await tap(x, y + dy)
            await expect(name).to_have_text("Ritual")
            assert await page.evaluate(INSIDE)
            await tap(x, y + 60)
            await expect(page.locator(HINT)).to_have_count(0)
        await expect(page.locator(CARD)).to_have_count(1)
        await page.wait_for_timeout(350)
        await tap(x, y + 60)
        await expect(page.locator(CARD)).to_have_count(0)
        # cards to choose from: an icon is read, never chosen by accident; the card itself still is
        two_quests(room)
        await expect(page.locator(".v-pick .pickc")).to_have_count(2)
        icon, title = await middle(page, ".pickc .k3pr [data-h]"), await middle(page, ".pickc .k3ti")
        await page.wait_for_timeout(150)  # scrolling to it is over
        await tap(*icon)
        await expect(name).to_contain_text("proof")
        assert await page.evaluate(INSIDE)
        await tap(*title)
        await expect(page.locator(HINT)).to_have_count(0)
        await page.wait_for_timeout(350)
        assert g.pending["kind"] == "cards"
        await tap(*title)
        await expect(page.locator(".v-pick .pickc")).to_have_count(0)
        assert g.P[s]["quest"]

    play(scene, size=size, heroes=("geralt", "triss"), touch=True)


@pytest.mark.parametrize("size", [(1440, 900), (844, 390), (390, 844)])
def test_where_development_cards_come_from_and_go_to(size):
    """The deck shows what is left in it; the choice says what becomes of the cards not kept, for these cards only."""

    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        room._step += 1
        deck = g.P[s]["deck"]
        del deck[:-6]
        show(room)
        if size[0] == 844:
            await page.click("[data-a='tab|me']")
        left = page.locator('#tray [data-key="ar-develop"] .deckn')
        await expect(left).to_have_text("6")
        await left.hover()
        await expect(page.locator(f"{HINT} small").first).to_have_text("6 cards left")
        assert await page.evaluate(INSIDE)
        await page.mouse.move(2, 2)
        # three drawn, two kept: the third one goes under the three that are left
        under = page.locator(".pickwhy.under")
        resolve(room, [("devcard", 3, 2)], s)
        for _ in range(2):
            await expect(under).to_contain_text(
                "The card you do not keep goes to the bottom of your own development deck"
            )
            await expect(under).to_contain_text(
                "under the 3 cards left in it. It is not discarded, and nobody else sees it."
            )
            assert not await unfit(page)
            third, n = g.pending["cards"][1], len(g.pending["cards"])
            await page.locator(".pickc").first.click()
            await expect(page.locator(".pickc")).to_have_count(n - 1 if n > 2 else 0)
        await expect(left).to_have_text("4")
        assert deck[0] == third
        room._step += 1
        resolve(room, [("devcard", 3, 1)], s)
        await expect(under).to_contain_text("The 2 cards you do not keep go to the bottom of your own development deck")
        await expect(under).to_contain_text(
            "under the 1 card left in it. They are not discarded, and nobody else sees them."
        )
        assert not await unfit(page)
        # other choices share the window and its heading, not the sentence
        clean(room)
        room._step += 1
        resolve(room, [("custom", "protector", ())], s, res={"sw": 4})
        await expect(page.locator(".v-pick .mh h2")).to_have_text("Keep which card?")
        await expect(under).to_have_count(0)

    play(scene, size=size)


def test_the_board_shows_what_defeats_a_monster():
    """The Phantom and the Wraith have a ritual number in place of a sword number: on the board as well."""

    async def scene(page: Page, room: Room) -> None:
        g, _s = clean(room)
        ids = ("ESC_6", "EMC_4", "ESC_7")
        own(g, *ids)
        for reg, cid in zip(D.REGIONS, ids, strict=False):
            g.Z[reg] = {"ff": 0, "mon": [{"id": cid, "up": 1}]}
        show(room)
        for reg, cid in zip(D.REGIONS, ids, strict=False):
            m = C.MONSTER[cid]
            chips = page.locator(f'.zone4[data-key="z-{reg}"] [data-h^="need."]')
            first = "att" if m["att"] else "sp"
            await expect(chips).to_have_text([str(m[first]), str(m["def"])])
            assert await chips.evaluate_all("(l) => l.map((e) => e.dataset.h)") == [f"need.{first}", "need.def"]
            await chips.first.hover()
            await expect(page.locator(f"{HINT} b").first).to_have_text(
                "Swords needed" if m["att"] else "Rituals needed"
            )

    play(scene)


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT])
def test_the_hero_sheet_shows_two_spaces_and_hides_no_token(size):
    """The same two columns in the tray and on the full sheet. An action already taken can be wounded in the same turn:
    the action token once lay on the wound."""

    async def scene(page: Page, room: Room) -> None:
        g, _s = clean(room)
        for p in g.P:
            p["rows"]["travel"].update(tok=1, wd=1, ff=1)
            p["rows"]["investigate"].update(tok=1, wd=2)
            p["rows"]["rest"].update(tok=1)
        show(room)
        if size == PHONE:
            await page.click("[data-a='tab|me']")
        for sheet in ("#tray .sheet", ".v-hero .sheet"):
            if sheet != "#tray .sheet":
                await page.locator(".ex.eye").evaluate("(e) => e.click()")
            row = page.locator(f'{sheet} [data-key="ar-travel"]')
            await expect(row.locator(".sp")).to_have_count(2)
            for key, tokens in (
                ("travel", ("ff", "w", "tok")),
                ("investigate", ("ws", "tok")),
                ("rest", ("tok",)),
            ):
                for token in tokens:
                    one = page.locator(f'{sheet} [data-key="ar-{key}"] .sp [data-h="{token}"]')
                    await expect(one).to_have_count(1)
                    assert await one.evaluate("""(e) => { e.scrollIntoView({ block: "center" });
                      const r = e.getBoundingClientRect();
                      return e.contains(document.elementFromPoint(r.x + r.width / 3, r.y + r.height / 3)); }"""), (
                        key,
                        token,
                    )
        assert not await unfit(page)

    play(scene, size=size, heroes=("yarpen", "triss"))


@pytest.mark.parametrize("size", [DESKTOP, PHONE, UPRIGHT, (360, 640)])
def test_every_hero_shows_all_faces_of_their_dice(size):
    async def scene(page: Page, room: Room) -> None:
        async def check(box: Any, hero: str) -> None:
            h = D.HEROES[hero]
            await expect(box.locator(".hdie")).to_have_count(len(h["dice"]))
            await expect(box.locator(".dtile")).to_have_count(6 * len(h["dice"]))
            await expect(box.locator(".dtile.win")).to_have_count(sum(f in h["success"] for d in h["dice"] for f in d))
            await expect(box.locator(".hdcap")).to_contain_text(f"{len(h['dice'])} hero di")

        for seat, hero in enumerate(("geralt", "yarpen")):
            clean(room)
            show(room)
            await page.evaluate("(n) => document.querySelector(`.hero[data-seat='${n}'] .av`).click()", seat)
            await expect(page.locator(".v-hero h2")).to_have_text(D.HEROES[hero]["title"])
            await check(page.locator(".v-hero .hdice"), hero)
            assert not await unfit(page)
            await page.keyboard.press("Escape")
        room._to_lobby()
        await page.wait_for_selector(".v-lobby .hc")
        for i, hero in enumerate(D.HERO_ORDER):
            await check(page.locator(".v-lobby .hc").nth(i), hero)
        assert not await unfit(page)

    play(scene, size=size, heroes=("geralt", "yarpen"))


# ------------------------------------------------------------------ journeys
@pytest.mark.parametrize("size", [OWNER, (1440, 900), (844, 390), (390, 844)])
def test_a_journey_says_what_each_cost_comes_from(size):
    async def scene(page: Page, room: Room) -> None:
        async def reads(place: str) -> str:
            await page.locator(f"g.reach[data-a='goto|{place}']").dispatch_event("click")
            await expect(page.locator(".pop h3")).to_have_text(place)
            assert not await unfit(page), place
            boxes.add(await page.locator(".pop").evaluate("(e) => e.offsetHeight"))
            return await page.locator(".pop").inner_text()

        def travel(loc: str, spell: bool) -> dict[str, list[dict[str, Any]]]:
            g, s = clean(room)
            g.P[s].update(loc=loc, gold=3, dev=[{"id": "XPTC_6", "ch": 1}] if spell else [])
            show(room)
            room._apply(s, {"t": "act", "r": "travel"})
            if spell:
                room._apply(s, {"t": "pick", "i": 0})
            ways: dict[str, list[dict[str, Any]]] = {}
            for o in g.pending["opts"]:
                ways.setdefault(o["to"], []).append(o)
            return ways

        boxes: set[int] = set()
        if size[0] < 900:
            await page.evaluate("document.querySelector('[data-a=\"tab|map\"]')?.click()")
        for loc in ("Oxenfurt", "Wyzima"):
            for spell in (False, True):
                ways = travel(loc, spell)
                await expect(page.locator("g.reach")).to_have_count(len(ways))
                for place, opts in ways.items():
                    words = await reads(place)
                    assert ("War track +1 (Teleportation)" in words) == spell
                    assert words.count("1 foul fate card for") == sum(o["n"] - o["add"] > 1 for o in opts)
                    for o in opts:
                        split = f"{o['n']} routes: {o['n'] - o['add']} + {o['add']} by the Spell"
                        assert not o["add"] or split in words
        assert size[0] < 900 or len(boxes) == 1  # the box holds still

    play(scene, size=size)


@pytest.mark.parametrize("size", [(1455, 782), (844, 390), (390, 844)])
def test_the_header_button_fills_the_screen_and_leaves_it_again(size):
    async def scene(page: Page, room: Room) -> None:
        button = page.locator("#hdr [data-a=full]")
        await expect(button).to_be_in_viewport(ratio=0.99)
        await button.click()
        await page.wait_for_function("() => !!document.fullscreenElement")
        await expect(button).to_have_attribute("title", "Leave full screen (Esc)")
        await button.click()
        await page.wait_for_function("() => !document.fullscreenElement")
        await expect(button).to_have_attribute("title", "Full screen")

    play(scene, size=size)


SIDEWAYS = [(844, 390), (932, 430), (667, 375), (568, 320)]


@pytest.mark.parametrize("size", [*SIDEWAYS, UPRIGHT, (360, 640), OWNER])
@pytest.mark.parametrize("what", ["End turn", "Get up"])
def test_the_button_that_ends_a_turn_is_always_in_sight(what, size):
    """What lies above it in the tray once pushed it out of the window of a phone held sideways."""

    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        g = room.game
        for much in (False, True):
            if much:
                g.P[s]["dev"] = [{"id": c, "ch": 1} for c, x in C.DEV.items() if x["hero"] == g.P[s]["hero"]][:8]
                g.P[s]["gf"] = [{"id": c, "ch": None} for c in list(C.GOOD)[:6]]
            if what == "End turn":
                g.turn.update(n=2, acts=["travel", "rest"])
            else:
                g.P[s]["delayed"] = True
            show(room)
            if size != OWNER:
                await page.click(f"[data-a='tab|{'me' if size[0] > size[1] else 'map'}']")
            button = page.locator("#tray .big.pri")
            await expect(button).to_contain_text(what)
            end = "(e) => (e.scrollTop = e.scrollHeight)"
            for _ in range(2):  # at the beginning of the tray, and at its end
                r = await button.bounding_box()
                assert r["x"] >= 0 and r["y"] >= 0 and r["height"] >= (30 if size == OWNER else 40)
                assert r["x"] + r["width"] <= size[0] and r["y"] + r["height"] <= size[1], (size, r)
                assert await on_screen(page, "#tray .big.pri")
                await page.locator("#tray").evaluate(end)
            assert await unfit(page) == []
            if much and size != OWNER:  # and nothing of the tray is out of reach behind it
                r = await button.bounding_box()
                parts = page.locator("#tray :is(.kept, .gfs, .devs, .op5)")
                last = await parts.evaluate_all(
                    "(all) => Math.max(...all.map((e) => e.getBoundingClientRect().bottom))"
                )
                assert last <= r["y"] + 1, (size, last, r)
        turn = (room._step, g.turn["n"])
        await button.click()
        await until(page, lambda: (room._step, g.turn["n"]) != turn)

    play(scene, size=size, heroes=("yarpen", "geralt"))


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT])
def test_the_rules_open_at_their_beginning(size):
    async def scene(page: Page, room: Room) -> None:
        await page.click("#hdr [data-a=rules]")
        await expect(page.locator(".rules h2")).to_be_in_viewport(ratio=0.99)
        assert await page.locator(".rules").evaluate("(e) => e.scrollTop") == 0
        assert await page.evaluate("document.activeElement.textContent") == "Got it"

    play(scene, size=size)


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT])
@pytest.mark.parametrize("gone", ["**/art/**", "**/art/{geralt-avatar,triss-*,bear-*}.avif"])
def test_without_the_pictures_drawings_stand_in_and_nothing_looks_broken(gone, size):
    """The painted pictures are not in the repository: a fresh copy of it has none, and one may always fail to come."""
    broken = """() => {
      const asked = [...document.querySelectorAll("img, image")].map((e) => [e, e.src || e.href.baseVal]);
      const lost = asked.filter(([e, src]) => LOST.test(src) || (e.complete === true && !e.naturalWidth));
      return lost.map(([, src]) => src); }""".replace(
        "LOST", r"/\/art\//" if gone == "**/art/**" else r"/\/art\/(geralt-avatar|triss-|bear-)/"
    )

    async def scene(page: Page, room: Room) -> None:
        await page.context.route(gone, lambda route: route.abort())
        await reload(page)
        g, s = clean(room)
        own(g, "ESC_9", "ESC_3")
        g.Z["green"]["mon"] = [{"id": "ESC_9", "up": 1}]
        g.Z["red"]["mon"] = [{"id": "ESC_3", "up": 1}]
        show(room)

        async def whole(sel: str) -> None:
            """No picture is broken, and where the bear or Triss should be something is drawn."""
            await page.wait_for_selector(sel, state="attached")
            await page.wait_for_timeout(400)
            assert await page.evaluate(broken) == [], sel

        await whole("#zones .zone4 svg svg")
        await page.evaluate("document.querySelector(`[data-a='mons|green']`).click()")
        await whole(".monc .m3pic svg.m3art")
        await page.keyboard.press("Escape")
        await page.evaluate("document.querySelector(`[data-a='sheet|0']`).click()")
        await whole(".v-hero .mh svg")
        await page.keyboard.press("Escape")
        g.Z[g.region(s)] = {"ff": 0, "mon": [{"id": "ESC_9", "up": 1}]}
        g.P[s]["dev"] = [{"id": "XPTC_4", "ch": 1}]
        faces(g, "sword", "shield", "sword", "ritual")
        resolve(room, [("full_moon_fight", s)], s)
        await whole(".v-battle .m3pic svg.m3art")
        room._to_lobby()
        await whole(".v-lobby .hc .ar svg.bust")

    play(scene, size=size)


@pytest.mark.parametrize("size", [OWNER, PHONE, UPRIGHT])
def test_a_potion_is_taken_back_with_a_button(size):
    async def scene(page: Page, room: Room) -> None:
        g, s = clean(room)
        g.P[s]["dev"] = [{"id": "XPGC_9", "ch": 2}, {"id": "XPGC_11", "ch": 2}]
        resolve(room, C.INV["TMD_37"]["ops"], s, card="TMD_37")
        undo = page.locator(".v-battle .bgo .btn", has_text="Undo")
        await expect(page.locator(".v-battle .bgo .btn.pri")).to_have_text("Roll the dice")
        await expect(undo).to_have_count(0)
        await page.locator(".v-battle .obtn .btn").first.click()
        await expect(undo).to_be_visible()
        assert g.P[s]["dev"][0]["ch"] == 1 and await unfit(page) == []
        await undo.click()
        await expect(undo).to_have_count(0)
        assert room.game.P[s]["dev"][0]["ch"] == 2 and not room.game.bt["dice"]

    play(scene, size=size, heroes=("geralt", "triss"))
