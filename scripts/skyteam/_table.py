"""Shared dev helper: two browser contexts (Pilot and Co-Pilot) sit at one table and take off."""

import time

URL = "http://localhost:8765"  # `uv run bg serve --port 8765`


def new_table(page) -> str:
    """Open a Sky Team table straight away (no game vote on the room page) and return its link."""
    page.goto(URL)
    code = page.evaluate("fetch('/g/skyteam/api/rooms', {method: 'POST'}).then((r) => r.json()).then((j) => j.room)")
    return f"{URL}/g/skyteam/r/{code}"


def open_table(browser, scenario: str, viewport=None, scale: int = 1):
    viewport = viewport or {"width": 1700, "height": 1000}
    pages = [browser.new_context(viewport=viewport, device_scale_factor=scale).new_page() for _ in range(2)]
    errs: list[str] = []
    for pg in pages:
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pilot, copilot = pages
    pilot.goto(new_table(pilot))
    pilot.wait_for_selector(".lb-row")
    copilot.goto(pilot.url)
    copilot.wait_for_selector(".lb-row")
    pilot.click(f'.lb-row[data-id="{scenario}"]')
    pilot.click('button[data-act="claim"][data-seat="pilot"]')
    copilot.click('button[data-act="claim"][data-seat="copilot"]')
    time.sleep(0.3)
    pilot.click(".lb-takeoff:not(.lb-wait)")
    for pg in pages:
        pg.wait_for_selector(".board")
    return pilot, copilot, errs
