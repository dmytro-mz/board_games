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
from fits import tiny, unfit
from playwright.async_api import Page, async_playwright, expect
from shot import (
    CHROME,
    away,
    back,
    clean,
    faces,
    obstacles,
    on_screen,
    own,
    pick_of_five,
    region_taken,
    reroll,
    resolve,
    show,
    signs,
    where_to,
    which_region,
)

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
async def table(
    size: tuple[int, int] = (1440, 900), heroes: tuple[str, ...] = ("triss", "geralt"), motion: str = "reduce"
) -> AsyncIterator:
    room = prepare("play", 3, 3, heroes)
    room.delay_scale = 5000.0  # the bots wait while we look
    async with serving(game_app("witcher", delay_scale=0.0), room, free_port()) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": size[0], "height": size[1]}, reduced_motion=motion)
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
        await page.click(".v-hero .hsmall .hc")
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
        await page.wait_for_function("window.__seen.length >= 5 && !document.querySelector('.bres, .reveal')")
        seen, clash = await page.evaluate("[window.__seen, [...window.__clash]]")
        assert not clash
        titles = {c: (C.INV.get(c) or C.FATE.get(c))["title"] for c in (first, second, third)}
        for title in titles.values():
            assert any(title in x for x in seen), (title, seen)
        if size != DESKTOP:  # one place for everything: in the order it happened
            order = [next(i for i, x in enumerate(seen) if t in x and "rolls" not in x) for t in titles.values()]
            assert order == sorted(order), seen

    play(scene, size=size, motion="no-preference")


def test_the_question_after_a_roll_waits_for_the_result_and_comes_when_it_is_put_away():
    async def scene(page: Page, room: Room) -> None:
        _g, s = clean(room)
        resolve(room, [("roll", 1, (("wound_n", 1, 0),), (("wound_n", 1, 0),), ())], s, card="TMD_38")
        await page.wait_for_selector(".bres")
        dock = page.locator(".dock .opt.go")
        await expect(dock.first).to_be_hidden()
        await page.click(".bres")
        await expect(dock.first).to_be_visible(timeout=700)

    play(scene, motion="no-preference")


def test_results_of_others_that_still_wait_do_not_hold_up_your_question():
    async def scene(page: Page, room: Room) -> None:
        _g, s = clean(room)
        for card in ("TMD_5", "TMD_7", "TMD_12", "TMD_13"):
            tell(room, rolled(1 - s, card))
        await page.wait_for_selector(".bres")
        resolve(room, [("roll", 1, (("wound_n", 1, 0),), (("wound_n", 1, 0),), ())], s, card="TMD_38")
        await expect(page.locator(".dock .opt.go").first).to_be_visible(timeout=2000)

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
            if shown < n + 4:
                assert size == DESKTOP and n > 7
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
def test_a_drawn_card_can_be_read_and_a_click_puts_it_away(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        await page.evaluate(CLOCK)
        card = "TMD_13"  # rolls dice: the result waits for the card on a phone
        tell(room, {"e": "invcard", "s": s, "card": card}, rolled(s, card))
        await page.wait_for_selector(".bres", timeout=8000)
        await page.wait_for_function("!document.querySelector('.reveal')")
        tell(room, {"e": "ffcard", "s": 1 - s, "card": "BFC_7"})
        await page.wait_for_function("window.__log.filter((r) => r.kind === 'reveal').length === 2")
        await page.wait_for_function("!document.querySelector('.reveal')")
        own, other = [r for r in await page.evaluate(SEEN) if r["kind"] == "reveal"]
        assert own["read"] >= 2400 and other["read"] >= 1400, (own, other)
        tell(room, {"e": "invcard", "s": s, "card": "TMD_5"})
        await page.click(".reveal")
        await expect(page.locator(".reveal")).to_have_count(0, timeout=1000)

    play(scene, size=size, motion="no-preference")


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
        await page.evaluate(CLOCK)
        full_moon(room)
        await page.wait_for_selector(".v-battle", state="visible", timeout=9000)
        card, battle = [r for r in await seen(page, 100) if r["kind"] in ("reveal", "v-battle")]
        assert "Full Moon" in card["text"] and card["read"] >= 2400 and card["to"] <= battle["from"]
        await expect(page.locator(".v-battle .mh .why b")).to_have_text("Full Moon")
        assert await unfit(page) == []
        assert await on_screen(page, ".v-battle .mh .why b")
        await page.click(".v-battle .mh .why b")  # and can be read again
        await expect(page.locator(".v-zoom .k3ti")).to_have_text("Full Moon")
        await page.keyboard.press("Escape")
        # a click on the card brings the battle at once
        clean(room)
        show(room)
        await expect(page.locator(".v-battle")).to_have_count(0)
        full_moon(room)
        await page.click(".reveal")
        await expect(page.locator(".v-battle")).to_be_visible(timeout=700)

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
        await page.evaluate(CLOCK)
        room._apply(s, {"t": "end"})
        assert g.over
        await page.wait_for_selector(".v-over", state="visible", timeout=9000)
        result, over = [r for r in await seen(page, 100) if r["kind"] != "turn"][:2]
        assert "Cockatrice" in result["text"] and over["kind"] == "v-over"
        assert result["to"] - result["from"] >= 2500 and result["to"] <= over["from"]

    play(scene, size=size, motion="no-preference")


@pytest.mark.parametrize("size", [DESKTOP, UPRIGHT])
def test_clicking_through_cards_and_results_brings_the_question_at_once(size):
    async def scene(page: Page, room: Room) -> None:
        s = seat_with(room)
        g = room.game
        g.events = [{"e": "ffcard", "s": s, "card": "BFC_7"}, rolled(s, "XPGC_1"), {"e": "final", "s": s}]
        resolve(room, [("fate", 1, False)], s)
        for sel in (".reveal", ".bres"):
            await page.click(f"{sel}:not(.out)")
        await expect(page.locator(".dock .opt.go").first).to_be_visible(timeout=2500)  # after "Final round!"
        # the turn goes on while something is still told: no question of yours is left hidden behind it
        full_moon(room)
        await page.wait_for_selector(".reveal")
        seat_with(room)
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
            await page.wait_for_selector(".dock:not(.wait)")
            await page.wait_for_timeout(300)
            assert await unfit(page) == [], ask.__name__
        # a zone itself answers, and so does the last button
        seat_with(room)
        room._step += 1
        which_region(room)
        await page.wait_for_selector(".zone4.go")
        assert await on_screen(page, ".dock .opt.go") and await on_screen(page, ".zone4.go")
        await page.locator(".zone4.go").last.click()
        await expect(page.locator(".dock:not(.wait)")).to_have_count(0)

    play(scene, size=size)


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
            pile[:] = [c for c in pile if c != "TMD_13"]
        g.idecks["b"].append("TMD_13")
        resolve(room, [("inv", "b", 1, 0)], s)
        room._narrate()
        await page.keyboard.press("Escape")
        await expect(page.locator(".reveal:not(.out)")).to_have_count(0)
        if size != DESKTOP:
            await page.click("[data-a='tab|map']")
        await page.locator(".pile4.inv[data-a='view|b']").click()
        await expect(page.locator(".v-pile .k3ti").first).to_have_text(C.INV["TMD_13"]["title"])
        assert await unfit(page) == []
        await page.click(".piles [data-a='view|ffd']")
        await expect(page.locator(".piles .on")).to_contain_text("Foul fate")
        await page.keyboard.press("Escape")
        await page.click("#b3" if size == DESKTOP else "[data-a='tab|log']")
        await page.locator(".le[data-a]").last.click()
        await expect(page.locator(".v-zoom .k3ti")).to_have_text(C.INV["TMD_13"]["title"])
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
