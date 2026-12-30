"""The Witcher's checks, only those that what changed calls for, side by side.

uv run python scripts/witcher/check.py            whatever changed since each check last passed
uv run python scripts/witcher/check.py --plan     only say what would run
uv run python scripts/witcher/check.py --all      everything
uv run python scripts/witcher/check.py ui fx      these, whether or not anything changed

Each check names the files it looks at. One that passed is not run again until one of them changes (the marks are kept in
shots/witcher/passed.json). perf_check measures, so it runs last and alone. Logs: shots/witcher/check/<name>.log.
stable.py is not here: tests/witcher/test_stable.py runs the same comparison.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import IO

ROOT = Path(__file__).resolve().parents[2]
MARKS = ROOT / "shots" / "witcher" / "passed.json"
LOGS = ROOT / "shots" / "witcher" / "check"

GAME, BOTS, WEB = "src/witcher/game", "src/witcher/bots", "src/witcher/web"
STATIC, PLATFORM = f"{WEB}/static", "src/boardgames"
RUN = ("scripts/witcher/demo.py", "scripts/witcher/shot.py", "scripts/witcher/fits.py")  # shared by the browser checks
CSS = (f"{STATIC}/game.css", f"{STATIC}/style.css")


@dataclass(frozen=True)
class Check:
    name: str
    looks_at: tuple[str, ...]  # files and folders, from the root of the repository
    commands: tuple[str, ...]  # run one after another, stopping at the first that fails
    alone: bool = False
    again: str = ""  # run after a failure, on its own: what only failed because everything ran at once passes now


def script(path: str, *args: str) -> str:
    return " ".join(("uv run python", path, *args))


CHECKS = (
    Check(
        "lint",
        ("src", "tests", "scripts", "pyproject.toml"),
        (
            "uv run ruff check src/witcher tests/witcher scripts/witcher src/boardgames",
            "uv run ruff format --check src/witcher tests/witcher scripts/witcher",
        ),
    ),
    Check(
        "tests",
        ("src", "tests", "scripts", "pyproject.toml"),
        ("uv run pytest tests/witcher -n auto -q",),  # (owner) no other game is tested
        again="uv run pytest tests/witcher --lf -n 0 -q",  # a busy machine can fail a browser test that waits
    ),
    Check("fuzz", (GAME, BOTS, "scripts/witcher/fuzz.py"), (script("scripts/witcher/fuzz.py", "-n", "40"),)),
    Check(
        "ui",  # whole games played by clicking
        (GAME, BOTS, WEB, PLATFORM, "scripts/witcher/ui_check.py", *RUN),
        (script("scripts/witcher/ui_check.py"),),
    ),
    Check(
        "fx",  # events are shown, heard and cleaned up
        (f"{STATIC}/fx.js", f"{STATIC}/sound.js", f"{STATIC}/app.js", f"{STATIC}/state.js", *CSS,
         "scripts/witcher/fx_check.py", *RUN),
        (script("scripts/witcher/fx_check.py"),),
    ),
    Check("shot", (STATIC, "scripts/witcher/shot.py", *RUN), (script("scripts/witcher/shot.py"),)),
    Check(
        "fits",  # every card's words fit its card
        (f"{STATIC}/cards.js", f"{STATIC}/art.js", f"{STATIC}/text.js", *CSS, f"{GAME}/cards.py", f"{GAME}/text.py",
         f"{GAME}/public.py", "scripts/witcher/fits.py"),
        (script("scripts/witcher/fits.py"),),
    ),
    Check(
        "room",  # create, vote, play, go back
        (WEB, PLATFORM, "scripts/platform/ui_check.py"),
        (script("scripts/platform/ui_check.py", "--games", "witcher"),),
    ),
    Check(
        "perf",
        (BOTS, WEB, PLATFORM, "scripts/platform/perf_check.py"),
        (script("scripts/platform/perf_check.py", "--games", "witcher"),),
        alone=True,
    ),
)  # fmt: skip


def fingerprint(check: Check) -> str:
    """Changes when a file the check looks at changes, comes or goes (and when the check itself is changed)."""
    files: set[Path] = set()
    for one in check.looks_at:
        path = ROOT / one
        files.update([path] if path.is_file() else (f for f in path.rglob("*") if f.is_file()))
    h = hashlib.sha1("\n".join(check.commands).encode())
    for f in sorted(files):
        if "__pycache__" not in f.parts and not f.name.startswith("."):
            h.update(f.relative_to(ROOT).as_posix().encode() + b"\0" + hashlib.sha1(f.read_bytes()).digest())
    return h.hexdigest()


def clock(seconds: float) -> str:
    return f"{int(seconds) // 60}:{int(seconds) % 60:02}"


async def execute(command: str, out: IO[bytes]) -> bool:
    proc = await asyncio.create_subprocess_exec(*command.split(), cwd=ROOT, stdout=out, stderr=out)
    return await proc.wait() == 0


async def run(check: Check, others: tuple[asyncio.Task[bool], ...] = ()) -> bool:
    """`others`: what runs beside it, waited for before a failure is tried again."""
    start = time.monotonic()
    log = LOGS / f"{check.name}.log"
    note = ""
    with log.open("wb") as out:
        for command in check.commands:
            ok = await execute(command, out)
            if not ok:
                break
    if not ok and check.again:
        first = log.read_text(errors="replace")
        await asyncio.gather(*others)
        with log.open("ab") as out:
            ok = await execute(check.again, out)
        if ok:
            names = [line.split()[1] for line in first.splitlines() if line.startswith("FAILED ")]
            note = f"  (failed while all ran at once, passed alone: {', '.join(names)})"
    print(f"{'ok  ' if ok else 'FAIL'}  {check.name:6} {clock(time.monotonic() - start)}{note}", flush=True)
    if not ok:
        tail = log.read_text(errors="replace").splitlines()[-25:]
        print("\n".join(f"      {line[:200]}" for line in tail), f"\n      all of it: {log}", flush=True)
    return ok


async def main() -> int:
    ap = argparse.ArgumentParser(description="The Witcher's checks for what changed, side by side.")
    ap.add_argument("names", nargs="*", metavar="check", help=", ".join(c.name for c in CHECKS))
    ap.add_argument("--all", action="store_true", help="everything, changed or not")
    ap.add_argument("--plan", action="store_true", help="only say what would run")
    args = ap.parse_args()
    if unknown := set(args.names) - {c.name for c in CHECKS}:
        ap.error(f"no such check: {', '.join(sorted(unknown))}")

    passed = json.loads(MARKS.read_text()) if MARKS.exists() else {}
    marks = {c.name: fingerprint(c) for c in CHECKS}  # before they run: an edit made meanwhile is checked next time
    if args.names:
        todo = [c for c in CHECKS if c.name in args.names]
    else:
        todo = [c for c in CHECKS if args.all or passed.get(c.name) != marks[c.name]]
    if not todo:
        print("Nothing changed since the last pass.")
        return 0
    print("to run:", " ".join(c.name for c in todo), flush=True)
    if args.plan:
        return 0

    LOGS.mkdir(parents=True, exist_ok=True)
    start = time.monotonic()
    together = [c for c in todo if not c.alone]
    plain = {c: asyncio.create_task(run(c)) for c in together if not c.again}
    retried = {c: asyncio.create_task(run(c, tuple(plain.values()))) for c in together if c.again}
    results = {c: await task for c, task in (plain | retried).items()}
    for c in todo:
        if c.alone:
            results[c] = await run(c)

    for c, ok in results.items():
        if ok:
            passed[c.name] = marks[c.name]
        else:
            passed.pop(c.name, None)
    MARKS.write_text(json.dumps(passed, indent=1))
    failed = [c.name for c, ok in results.items() if not ok]
    print(f"{'failed: ' + ' '.join(failed) if failed else 'all passed'} in {clock(time.monotonic() - start)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
