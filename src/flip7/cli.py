from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Flip 7: bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int]) -> tuple[list[int], list[int]]:
    from flip7.bots import make_bot
    from flip7.runner import play_game

    keys, seed = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always sits in the same place
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed)
    totals = [game.totals[(i - shift) % n] for i in range(n)]
    winners = [(w + shift) % n for w in game.result["winners"]]  # type: ignore[index]
    return totals, winners


@app.command("eval")
def eval_cmd(
    bots: Annotated[
        str,
        typer.Option("-a", help="Comma-separated bot keys, one per seat (3-18; random, thumb, careful are yardsticks)"),
    ] = "counter,thumb,thumb,careful",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 40,
    workers: int = 8,
) -> None:
    """Bots play each other: the average final total and the number of wins per seat."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s) for s in range(games)], chunksize=1))
    table = Table(title=f"{games} games · {time.time() - started:.1f}s")
    for col in ("seat", "bot", "mean total", "wins", "win %"):
        table.add_column(col)
    for i, key in enumerate(keys):
        column = [r[0][i] for r in results]
        wins = sum(1 for r in results if i in r[1])
        table.add_row(str(i + 1), key, f"{statistics.mean(column):.0f}", str(wins), f"{100 * wins / games:.0f}%")
    console.print(table)
