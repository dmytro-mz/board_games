"""Frame-by-frame check of the card animations in a human-vs-human game (two browsers).

Samples every animation frame of both players' pages (hand cards: place and visibility; cards in the air) while one
player plays two cards and the other recruits, then reports what looks wrong: cards that show up while their flight
is still under way, hands that shift while the played cards are still leaving, a flying card that lands on nothing.

uv run python scripts/avenue/anim_check.py [--rounds 3] [--seed 5] [--noise] [--dump trace.json]

--noise: presence updates (reconnects, renames) arrive in the middle of the animations, as they do in a real room.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import random
import sys
from pathlib import Path

from playwright.async_api import Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import serving
from ui_check import my_move

from avenue.web.room import Room
from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKENS = ["a" * 32, "b" * 32]

# Runs in the page: one record per animation frame.
RECORDER = """
(() => {
  const w = window;
  w.__frames = [];
  w.__rec = true;
  const tick = (t) => {
    if (!w.__rec) return;
    const cards = [...document.querySelectorAll('[data-fly^="h-"], [data-fly^="hc-"]')].map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { k: el.dataset.fly, x: Math.round(r.left), y: Math.round(r.top), vis: cs.visibility !== 'hidden' && cs.opacity !== '0', tr: cs.translate };
    });
    const fly = [...document.querySelectorAll('.fly')].map((el) => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) };
    });
    const slots = ['up', 'down'].map((s) => {
      const el = document.querySelector(`[data-fly="slot-${s}"]`);
      const c = el && el.firstElementChild;
      return c ? getComputedStyle(c).visibility !== 'hidden' : false;
    });
    const deck = document.querySelector('[data-fly="deck"]');
    const dr = deck && deck.getBoundingClientRect();
    const piles = {
      deck: deck ? Number(deck.querySelector('.pile-n')?.textContent) : null,
      empty: !!(deck && deck.querySelector('.slot-empty')),
      at: dr ? [Math.round(dr.left), Math.round(dr.top)] : null,
      disc: [0, 1].map((p) => {
        const d = document.querySelector(`[data-fly="disc-${p}"]`);
        const r = d && d.getBoundingClientRect();
        return { used: d ? d.querySelectorAll('.pips i.used').length : null, at: r ? [Math.round(r.left), Math.round(r.top)] : null };
      }),
    };
    w.__frames.push({ piles, t: Math.round(t), cards, fly, slots, busy: window.agentAvenue.busy(), seq: window.agentAvenue.state()?.seq, ev: (window.agentAvenue.state()?.event?.events || []).map((e) => e.kind + (e.player ?? '')).join(',') });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})()
"""


def make_room(seed: int, mode: str = "simple", start: bool = True) -> Room:
    room = Room("HVHX", delay_scale=1.0, seed=seed)
    a = room.join(TOKENS[0], "Ann")
    room.join(TOKENS[1], "Bob")
    room.handle(a.id, {"type": "settings", "changes": {"mode": mode}})
    if start:
        room.handle(a.id, {"type": "start"})
    return room


async def settle(page: Page, extra: int = 400) -> None:
    for _ in range(200):
        if not await page.evaluate("window.agentAvenue.busy()"):
            break
        await page.wait_for_timeout(50)
    await page.wait_for_timeout(extra)


async def my_turn(page: Page) -> bool:
    return bool(await page.locator(".prompt.mine").count()) and not await page.evaluate("window.agentAvenue.busy()")


async def play_two(page: Page) -> None:
    me = await page.evaluate("window.agentAvenue.state().game.me")
    play = next(a for a in me["legal"] if a["type"] == "play")
    used: set[int] = set()
    for which in ("up", "down"):
        i = next(i for i, k in enumerate(me["hand"]) if k == play[which] and i not in used)
        used.add(i)
        await page.locator(".hand-card").nth(i).click()
    await page.locator(".prompt.mine button.primary").first.click()


async def recruit(page: Page, pick: int) -> None:
    await page.locator(".slot.pickable").nth(pick % 2).click()


def _came_from_afar(frames: list[dict], j: int, q: dict, c: dict) -> bool:
    """Follow the flight `q` (frame j) back a few frames: did it travel to the card `c` (not take off from it)?"""
    cur = q
    for back in range(1, 12):
        if j - back < 0:
            return False
        near = [r for r in frames[j - back]["fly"] if abs(r["x"] - cur["x"]) < 80 and abs(r["y"] - cur["y"]) < 80]
        if not near:
            return False
        cur = min(near, key=lambda r: abs(r["x"] - cur["x"]) + abs(r["y"] - cur["y"]))
        if abs(cur["x"] - c["x"]) + abs(cur["y"] - c["y"]) > 40:
            return True
    return False


def analyse(name: str, frames: list[dict]) -> list[str]:
    """Rules a smooth animation obeys; returns the violations found in one page's frames."""
    bad: list[str] = []
    for i, f in enumerate(frames):
        now = {c["k"]: c for c in f["cards"]}
        before = {c["k"]: c for c in frames[i - 1]["cards"]} if i else {}
        for k, c in now.items():
            b = before.get(k)
            # 1. a card shown in the hand while a flying card is still on its way to that very place
            if b and not b["vis"] and c["vis"]:
                for j in range(i + 1, min(i + 60, len(frames) - 1)):
                    g, nxt = frames[j], frames[j + 1]
                    if not next((x["vis"] for x in g["cards"] if x["k"] == k), False):
                        break  # hidden again for the next move
                    if g["t"] - f["t"] > 80 and any(
                        abs(q["x"] - c["x"]) < 7
                        and abs(q["y"] - c["y"]) < 7
                        and q["w"] < 200
                        and not any(abs(r["x"] - q["x"]) < 12 and abs(r["y"] - q["y"]) < 12 for r in nxt["fly"])
                        and _came_from_afar(frames, j, q, c)
                        for q in g["fly"]
                    ):
                        bad.append(
                            f"{name} t={f['t'] - frames[0]['t']}: card {k} shown {g['t'] - f['t']} ms before its card lands"
                        )
                        break
            # 2. a visible hand card sliding over a card that is still waiting to take off from the hand
            if c["vis"]:
                for q in f["fly"]:
                    if abs(q["x"] - c["x"]) < 25 and abs(q["y"] - c["y"]) < 25 and q["w"] < 200:
                        nxt = frames[i + 1]["fly"] if i + 1 < len(frames) else []
                        still = any(abs(r["x"] - q["x"]) < 1 and abs(r["y"] - q["y"]) < 1 for r in nxt)
                        prev_x = next((x["x"] for x in frames[i - 1]["cards"] if x["k"] == k), c["x"]) if i else c["x"]
                        next_x = next(
                            (x["x"] for x in frames[min(i + 1, len(frames) - 1)]["cards"] if x["k"] == k), c["x"]
                        )
                        # (a twin that waits under the identical card flying off is fine; only a card in motion counts)
                        moving = prev_x != c["x"] and next_x != c["x"]
                        if still and moving and c["tr"] != "none" and c["tr"] != "0px":
                            bad.append(f"{name} t={f['t']}: hand card {k} slides over a card that has not left yet")
    # 3. the deck count / "Empty" changes only while a card leaves the deck; a discard pip only as its card lands
    for i in range(1, len(frames) - 1):
        a, b, f = frames[i - 1]["piles"], frames[i]["piles"], frames[i]
        if a["deck"] is not None and b["deck"] is not None and a["deck"] != b["deck"]:
            where = b["at"]
            span = frames[max(0, i - 6) : i + 7]
            if not any(abs(q["x"] - where[0]) < 90 and abs(q["y"] - where[1]) < 90 for g in span for q in g["fly"]):
                bad.append(
                    f"{name} t={f['t'] - frames[0]['t']}: deck count {a['deck']} -> {b['deck']} with no card leaving it"
                )
        if a["empty"] != b["empty"] and a["deck"] == b["deck"] and b["empty"] is not False:
            pass
        for p in (0, 1):
            ua, ub = a["disc"][p]["used"], b["disc"][p]["used"]
            if ua is not None and ub is not None and ub > ua:
                where = b["disc"][p]["at"]
                span = frames[max(0, i - 6) : i + 2]
                if not any(
                    abs(q["x"] - where[0]) < 120 and abs(q["y"] - where[1]) < 120 for g in span for q in g["fly"]
                ):
                    bad.append(f"{name} t={f['t'] - frames[0]['t']}: discard pip of seat {p} lit with no card arriving")
    return sorted(set(bad))


async def run(args: argparse.Namespace) -> None:
    room = make_room(args.seed, args.mode, start=not args.deal)
    app = game_app("avenue")
    traces: dict[str, list[dict]] = {}
    async with serving(app, room, 8791) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        pages: list[Page] = []
        for token in TOKENS:
            ctx = await browser.new_context(viewport={"width": 1280, "height": 800})
            page = await ctx.new_page()
            await page.goto(url.split("?")[0] + f"?me={token}")
            await page.wait_for_selector(".lobby" if args.deal else ".board")
            pages.append(page)
        if not args.deal:
            await asyncio.gather(*(settle(p, 800) for p in pages))
        problems: list[str] = []
        errors: list[str] = []
        if args.deal:  # the game starts in front of both players: the hands are dealt from the deck
            await asyncio.gather(*(p.wait_for_selector(".lobby") for p in pages))
            for p in pages:
                await p.evaluate(RECORDER)
            await pages[0].locator(".btn.start").click()
            await asyncio.gather(*(p.wait_for_selector(".board") for p in pages))
            await asyncio.gather(*(settle(p, 800) for p in pages))
            for i, p in enumerate(pages):
                frames = await p.evaluate("window.__rec = false; window.__frames")
                traces[f"deal-page{'AB'[i]}"] = frames
                problems += analyse(f"deal-page{'AB'[i]}", frames)
                shown = await p.evaluate("[...document.querySelectorAll('.arriving')].length")
                if shown:
                    problems.append(f"deal-page{'AB'[i]}: {shown} card(s) still hidden after the deal")
                deck = await p.evaluate("document.querySelector('[data-fly=deck] .pile-n').textContent")
                want = await p.evaluate("window.agentAvenue.state().game.deck")
                if int(deck) != want:
                    problems.append(f"deal-page{'AB'[i]}: deck shows {deck}, should be {want}")
            args.rounds = 0

        for p in pages:
            p.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        if args.soak:
            rng = random.Random(args.seed)
            for p in pages:
                await p.evaluate(RECORDER)
            moves = 0
            idle = 0
            while moves < args.soak and idle < 60 and room.status == "playing":
                did = False
                for p in pages:
                    if await my_move(p, rng):
                        moves += 1
                        did = True
                        if args.noise and rng.random() < 0.5:
                            await asyncio.sleep(rng.random() * 1.2)
                            room._emit({"kind": "presence"})
                idle = 0 if did else idle + 1
                await pages[0].wait_for_timeout(100)
            for p in pages:
                await settle(p, 800)
            print(f"soak: {moves} moves, status {room.status}")
            for i, p in enumerate(pages):
                frames = await p.evaluate("window.__rec = false; window.__frames")
                traces[f"soak-page{'AB'[i]}"] = frames
                problems += analyse(f"soak-page{'AB'[i]}", frames)
            args.rounds = 0
        for rnd in range(args.rounds):
            for _turn in (0, 1):
                who = -1
                for _ in range(100):
                    for i, p in enumerate(pages):
                        st = await p.evaluate("window.agentAvenue.state()")
                        legal = st["game"]["me"]["legal"] if st["game"] and st["game"]["me"] else []
                        if st["status"] == "playing" and any(a["type"] == "play" for a in legal) and await my_turn(p):
                            who = i
                    if who >= 0:
                        break
                    await pages[0].wait_for_timeout(100)
                if who < 0:
                    print(f"round {rnd}: nobody can play (game over?)")
                    break
                active = pages[who]
                other = pages[1 - who]
                for p in pages:
                    await p.evaluate(RECORDER)
                await play_two(active)
                if args.noise:
                    await asyncio.sleep(0.5)
                    room.set_host(room.members[room.seats[who].member_id].id)  # a presence update mid-flight
                    room._emit({"kind": "presence"})
                await settle(active, 300)
                await settle(other, 300)
                await other.wait_for_selector(".slot.pickable", timeout=5000)
                await recruit(other, rnd + _turn)
                await settle(active, 600)
                await settle(other, 600)
                for i, p in enumerate(pages):
                    frames = await p.evaluate("window.__rec = false; window.__frames")
                    name = f"r{rnd}-{'AB'[who]}-page{'AB'[i]}"
                    traces[name] = frames
                    problems += analyse(name, frames)
        problems += errors
        for i, p in enumerate(pages):
            lost = await p.evaluate("window.agentAvenue.unfollowed()")
            if lost:
                last = await p.evaluate("window.agentAvenue.unfollowedLast()")
                problems.append(f"page{'AB'[i]}: {lost} hand change(s) the animation could not follow: {last}")
        await browser.close()
    if args.dump:
        Path(args.dump).write_text(json.dumps(traces))
    print("\n".join(problems[:60]) or "no problems found")
    print(f"{len(problems)} problem(s)")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rounds", type=int, default=2)
    ap.add_argument("--seed", type=int, default=5)
    ap.add_argument("--noise", action="store_true")
    ap.add_argument("--deal", action="store_true", help="check the deal at the start of a game")
    ap.add_argument("--soak", type=int, default=0, help="play this many random moves, whole games")
    ap.add_argument("--mode", default="simple", choices=["simple", "advanced"])
    ap.add_argument("--dump")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
