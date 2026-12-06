from __future__ import annotations

import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="The Crew: Mission Deep Sea — bot missions")
console = Console()


def _run(args: tuple[str, int, int, int, bool]) -> tuple[bool, str]:
    from crew.bots import make_bot
    from crew.game.campaign import Campaign
    from crew.game.missions import mission
    from crew.runner import play_attempt

    key, number, n, seed, timed = args
    attempt = Campaign(seed).attempt(mission(number), n, timed=timed, auto=set(range(n)))
    play_attempt(attempt, [make_bot(key, seed * 31 + s) for s in range(n)])
    assert attempt.result is not None
    return attempt.result["won"], attempt.result["reason"]


@app.command("eval")
def eval_cmd(
    missions: Annotated[str, typer.Option("-m", help="Comma-separated mission numbers")] = "1,2,3,4,5",
    bot: Annotated[str, typer.Option("-a", help="Bot key: navigator or deckhand")] = "navigator",
    games: Annotated[int, typer.Option("-n", help="Attempts per mission")] = 40,
    players: Annotated[int, typer.Option("-p", help="Crew size, 3 to 5")] = 4,
    timed: Annotated[bool, typer.Option(help="Real-time versions of missions 14, 15, 16 and 26")] = False,
    workers: int = 8,
) -> None:
    """A crew of bots plays each mission many times; shows how often it is accomplished."""
    numbers = [int(x) for x in missions.split(",")]
    started = time.time()
    table = Table(title=f"{bot} crews of {players}")
    for col in ("mission", "won", "rate", "most common failure"):
        table.add_column(col)
    with ProcessPoolExecutor(workers) as ex:
        for number in numbers:
            results = list(ex.map(_run, [(bot, number, players, s, timed) for s in range(games)], chunksize=2))
            won = sum(1 for w, _ in results if w)
            reasons = [r for w, r in results if not w]
            top = max(set(reasons), key=reasons.count) if reasons else "-"
            table.add_row(str(number), f"{won}/{games}", f"{100 * won / games:.0f}%", top[:60])
    console.print(table)
    console.print(f"[dim]{time.time() - started:.0f}s[/]")
