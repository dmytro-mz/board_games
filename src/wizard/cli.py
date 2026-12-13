from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Wizard: bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int, str, bool]) -> list[int]:
    from wizard.bots import make_bot
    from wizard.game.engine import Options
    from wizard.runner import play_game

    keys, seed, bidding, no_even = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always sits in the same place
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed, Options(bidding, no_even))
    return [game.scores[(i - shift) % n] for i in range(n)]


@app.command("eval")
def eval_cmd(
    bots: Annotated[
        str, typer.Option("-a", help="Comma-separated bot keys, one per seat (3-6; random and thumb are yardsticks)")
    ] = "archmage,thumb,thumb,random",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 20,
    bidding: Annotated[str, typer.Option(help="turn or hidden")] = "turn",
    no_even: Annotated[bool, typer.Option(help="The optional no-even-bid rule")] = False,
    workers: int = 8,
) -> None:
    """Bots play each other and the average score per seat is shown."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s, bidding, no_even) for s in range(games)], chunksize=1))
    table = Table(title=f"{games} games · {time.time() - started:.1f}s")
    for col in ("seat", "bot", "mean", "best", "wins"):
        table.add_column(col)
    for i, key in enumerate(keys):
        column = [r[i] for r in results]
        wins = sum(1 for r in results if r[i] == max(r))
        table.add_row(str(i + 1), key, f"{statistics.mean(column):.0f}", str(max(column)), str(wins))
    console.print(table)
