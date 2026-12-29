"""Does everything fit? Nothing may stick out of its dialog, lie on its neighbour or be cut off.

uv run python scripts/witcher/fits.py [--shots]

`unfit(page)` looks at whatever is on the screen now (`shot.py` asks after every view). Run as a script it draws every card
of the game wherever a card can appear: in large, on the hero sheet, in the tray (on the desktop and on a phone), as an
enemy, as the quest beside the sheet and on the player cards; and fails when any word of any card is cut.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from playwright.async_api import Page, async_playwright

# Sizes are compared in screen pixels; T: rounding, borders and shadows.
FITS = r"""() => {
  const T = 1.5, out = [];
  const style = (e) => getComputedStyle(e);
  const shown = (e) => e.getClientRects().length > 0 && !e.closest(".rolling, .out") && style(e).visibility !== "hidden";
  const name = (e) => `${e.id ? "#" + e.id : "." + (e.className.baseVal ?? e.className).trim().split(/\s+/).join(".")} "${e.textContent.trim().slice(0, 32)}"`;
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter(shown);
  const clips = (e) => style(e).overflowX !== "visible" || style(e).overflowY !== "visible";
  // the parts of a box, down to the drawings and into nothing that scrolls or crops by itself
  const parts = (e) => [...e.children].filter(shown).flatMap((c) => [c, ...(c.ownerSVGElement || c.localName === "svg" || c.matches(".k3, .m3") || clips(c) ? [] : parts(c))]);
  const inside = (e, box) => e.left >= box.left - T && e.right <= box.right + T && e.top >= box.top - T && e.bottom <= box.bottom + T;
  const flat = (e) => [...e.children].filter((c) => style(c).display === "contents" || shown(c)).flatMap((c) => (style(c).display === "contents" ? flat(c) : [c]));

  // dialogs, prompts and result cards lie inside the window, and their parts inside them
  for (const box of all(".modal, .dock, .ask, .pop, .bres, .reveal, .menu, .zact, .rgrp")) {
    const r = box.getBoundingClientRect();
    if (!inside(r, { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) out.push(`${name(box)} leaves the window`);
    if (box.scrollWidth > box.clientWidth + T && style(box).overflowX !== "visible") out.push(`${name(box)} scrolls sideways`);
    const tall = style(box).overflowY === "auto" && box.scrollHeight > box.clientHeight; // it scrolls: only the sides count
    for (const p of parts(box)) {
      const q = p.getBoundingClientRect();
      if (!inside(tall ? { left: q.left, right: q.right, top: r.top, bottom: r.top } : q, r)) out.push(`${name(p)} leaves ${name(box)}`);
    }
  }
  for (const box of all(".tray2, .foelines, .bgo, .v-lobby .slot, .v-lobby .seatr, .v-battle .opt, .dock .opt, .v-pick .pickend, .op5, .hero, .btn, .dvs:last-child .bribe, .brd, .plan")) {
    const r = box.getBoundingClientRect();
    if (clips(box)) { if (box.scrollWidth > box.clientWidth + T) out.push(`${name(box)} is cut at the side`); continue; }
    for (const p of parts(box)) if (!p.matches(".badge, .react, .die5 *") && !inside(p.getBoundingClientRect(), r)) out.push(`${name(p)} leaves ${name(box)}`);
  }
  // neighbours keep out of each other's way
  for (const row of all(".v-battle .body, .v-battle .opt, .v-battle #dice, .bend, .dock .opt, .brd, .mh, .hrow, .rrow, .nm, .op5 .of")) {
    const c = flat(row).map((e) => [e, e.getBoundingClientRect()]);
    c.forEach(([a, p], i) => c.slice(i + 1).forEach(([b, q]) => {
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > T && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > T) out.push(`${name(a)} lies on ${name(b)}`);
    }));
  }
  // the parts of the table lie beside each other, and a question leaves in view what it asks about
  const hits = (a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return Math.min(p.right, q.right) - Math.max(p.left, q.left) > T && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > T; };
  const areas = all("#hdr, .board, .side, .tray, .rail");
  areas.forEach((a, i) => areas.slice(i + 1).forEach((b) => { if (hits(a, b)) out.push(`${name(a)} lies on ${name(b)}`); }));
  for (const p of all("#vp:not(.cmp) .dock.wait")) for (const c of all(".hero")) if (hits(p, c)) out.push(`${name(p)} lies on ${name(c)}`);
  const docks = all(".dock:not(.wait)");
  if (docks.length > 1 && hits(docks[0], docks[1])) out.push(`${name(docks[0])} lies on ${name(docks[1])}`);
  const ask = docks.find((d) => !d.matches(".pill"));
  if (ask && !all(".modal").length) {
    const about = ask.querySelector(".rdot, .foes .otx") ? ".zone4" : all(".arow5.pickrow").length ? ".arow5.pickrow, .armor .go" : ask.matches(".slim") ? "g.reach" : null;
    if (about && !all(about).length) out.push(`${name(ask)}: what it is about (${about}) is out of sight`);
    for (const e of about ? all(about) : []) if (hits(e, ask) || !inside(e.getBoundingClientRect(), { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) out.push(`${name(ask)} covers ${name(e)}`);
  }
  for (const b of all("#vp.cmp:not(:has(#dockw.wait)) .board")) if (!ask?.matches(".slim") && b.scrollTop === 0 && b.firstElementChild.getBoundingClientRect().top > b.getBoundingClientRect().top + 3) out.push("an empty strip above the board");
  // words that are cut: on the cards of the tray, the chips, the tokens of monsters
  for (const e of all(".dev .tx, .dev, .gf6, .qcard, .op5, .dchips, .plan, .k3ti, .mini, .v-lobby .hc")) {
    if (["auto", "scroll"].includes(style(e).overflowY)) continue;
    if (e.scrollHeight > e.clientHeight + 1 && style(e).overflowY !== "visible") out.push(`${name(e)}: ${e.scrollHeight - e.clientHeight}px of its words are cut`);
    if (e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)}: too wide by ${e.scrollWidth - e.clientWidth}px`);
  }
  for (const e of all(".m3tx")) for (const l of all(".ln", e)) if (!inside(l.getBoundingClientRect(), e.getBoundingClientRect())) out.push(`the words of ${e.closest(".m3").textContent.trim().slice(0, 40)} leave the token`);
  // a card: its words end above its foot (the trait, the markers, the board of side quests) or its edge
  for (const k of all(".k3")) {
    const foot = Math.min(k.getBoundingClientRect().bottom, ...all(".k3trait, .k3mk, .k3bot", k).map((e) => e.getBoundingClientRect().top));
    const body = Math.max(...all(".k3body, .k3s", k).map((e) => e.getBoundingClientRect().bottom));
    if (body > foot + 1) out.push(`card "${k.querySelector(".k3ti").textContent}": its words end ${Math.round(body - foot)}px too low`);
  }
  return [...new Set(out)];
}"""


async def unfit(page: Page) -> list[str]:
    return await page.evaluate(FITS)


# The words of a dialog that come out smaller than `min` screen pixels, whatever zoom or scale they are drawn at.
SMALL_WORDS = r"""([sel, min]) => {
  const box = document.querySelector(sel), k = box.getBoundingClientRect().width / box.offsetWidth, out = new Set();
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const text = walk.currentNode.data.trim(), e = walk.currentNode.parentElement;
    if (!text || e.closest("svg") || !e.getClientRects().length) continue;
    const px = parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom ?? 1) * k;
    if (px < min) out.add(`"${text.slice(0, 32)}" is ${px.toFixed(1)}px`);
  }
  return [...out];
}"""


async def tiny(page: Page, sel: str = ".v-battle", least: float = 11) -> list[str]:
    return await page.evaluate(SMALL_WORDS, [sel, least])


# Every card in one place it can appear: `where` is the class path of nested boxes around it.
DRAW = """async ([ids, where]) => {
  const at = performance.getEntriesByType("resource").map((e) => e.name).find((n) => n.endsWith("/cards.js"));
  const { cardFace, enemyFace } = await import(at);
  document.getElementById("allcards")?.remove();
  const box = Object.assign(document.createElement("div"), { id: "allcards" });
  box.style.cssText = "position:fixed;inset:0;overflow:auto;z-index:300;background:#222";
  const last = where.split(" ").pop();
  box.innerHTML = where.split(" ").slice(0, -1).map((c) => `<div class="${c.replaceAll(".", " ")}" style="position:static;display:flex;flex-wrap:wrap;transform:none;width:auto;height:auto;max-height:none">`).join("")
    + ids.map((id) => `<div class="${last.replaceAll(".", " ")}">${where.includes("mon") ? enemyFace(id) : cardFace(id, { ch: 0 })}</div>`).join("");
  document.getElementById("vp").append(box);
  await document.fonts.ready;
}"""


async def main() -> int:
    sys.path.insert(0, str(Path(__file__).parent))
    from demo import prepare, serving
    from shot import CHROME, OWNER, clean, show

    from boardgames.testing import game_app
    from witcher.game import cards as C
    from witcher.game.public import catalogue

    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", action="store_true", help="a picture of every group in shots/witcher/cards/")
    args = ap.parse_args()
    out = Path("shots/witcher/cards")
    if args.shots:
        out.mkdir(parents=True, exist_ok=True)
    cat = catalogue()["cards"]
    kind = {k: [i for i, c in cat.items() if c["kind"] == k] for k in {c["kind"] for c in cat.values()}}
    enemies = kind["monster"] + [i for i, c in cat.items() if c.get("enemy")]
    places = {
        "large": (
            "zoomc",
            kind["quest"] + kind["inv"] + kind["fate"] + kind["good"] + kind["dev"] + kind["companion"],
        ),
        "sheet-dev": ("v-hero hdev hc", kind["dev"]),
        "enemies": ("v-pick monc", enemies),
    }
    errors: list[str] = []
    checked = 0
    app = game_app("witcher", delay_scale=0.0)
    for heroes in (("triss", "geralt", "yarpen", "dandelion"), ("dandelion", "yarpen")):
        room = prepare("play", 3, 3, heroes)
        room.delay_scale = 500.0
        async with serving(app, room, 0) as url, async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME)
            for tag, w, h in (("desktop", 1440, 900), ("owner", *OWNER), ("phone", 844, 390), ("upright", 390, 844)):
                page = await browser.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce")
                page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
                await page.goto(url)
                await page.wait_for_selector("#tbl .tray", state="attached")
                if await page.locator(".rot-box .btn").count():
                    await page.click(".rot-box .btn")

                async def look(what: str, page: Page = page, tag: str = tag, n: int = len(heroes)) -> None:
                    errors.extend(f"{tag}, {n} heroes, {what}: {x}" for x in await unfit(page))
                    if args.shots:
                        await page.screenshot(path=str(out / f"{tag}-{n}-{what.replace(' ', '-')}.png"))

                if len(heroes) == 4 and tag == "desktop":
                    for what, (where, ids) in places.items():
                        await page.evaluate(DRAW, [ids, where])
                        await look(what)
                        checked += len(ids)
                    await page.evaluate("document.getElementById('allcards').remove()")
                g, s = clean(room)
                if tag == "phone":
                    await page.click("[data-a='tab|me']")
                p, quests, dev, good = g.P[s], list(C.QUEST), list(C.DEV), list(C.GOOD)
                p["gold"] = 9
                for i in range(0, max(len(quests), len(dev)), 5):
                    p["dev"] = [{"id": c, "ch": 1} for c in dev[i : i + 5]]
                    p["gf"] = [{"id": c, "ch": 3 if C.GOOD[c]["keep"] else None} for c in good[i : i + 4]]
                    for k, q in enumerate(g.P):
                        q["quest"] = {"id": quests[(i + k) % len(quests)], "sq": [0, 0], "sup": 0}
                    show(room)
                    await page.wait_for_timeout(60)
                    await look(f"tray {i // 5}")
                    checked += len(p["dev"]) + len(p["gf"]) + g.n
                await page.close()
            await browser.close()
    print(f"{checked} cards drawn; errors:", "none" if not errors else "\n  " + "\n  ".join(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
