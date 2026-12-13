from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Azul: bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int, bool]) -> list[tuple[int, bool]]:
    from azul.bots import make_bot
    from azul.runner import play_game

    keys, seed, free = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always goes first
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed=seed, free_wall=free)
    assert game.result is not None
    return [(game.result["scores"][(i - shift) % n], (i - shift) % n in game.result["winners"]) for i in range(n)]


@app.command("eval")
def eval_cmd(
    bots: Annotated[
        str, typer.Option("-a", help="Comma-separated bot keys, one per seat (2-4; random and greedy are yardsticks)")
    ] = "mosaicist,greedy",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 40,
    free: Annotated[bool, typer.Option(help="The grey side of the boards: free wall")] = False,
    workers: int = 8,
) -> None:
    """Bots play each other and the average score and the wins per seat are shown."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s, free) for s in range(games)], chunksize=2))
    table = Table(title=f"{games} games · {time.time() - started:.1f}s")
    for col in ("seat", "bot", "mean", "best", "wins"):
        table.add_column(col)
    for i, key in enumerate(keys):
        column = [r[i][0] for r in results]
        wins = sum(1 for r in results if r[i][1])
        table.add_row(str(i + 1), key, f"{statistics.mean(column):.1f}", str(max(column)), str(wins))
    console.print(table)
