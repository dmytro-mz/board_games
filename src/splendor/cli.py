from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Splendor: bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int]) -> tuple[list[int], list[bool], int]:
    from splendor.bots import make_bot
    from splendor.runner import play_game

    keys, seed = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always goes first
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed=seed)
    assert game.result is not None, "the game did not finish"
    res = game.result
    scores = [res["scores"][(i - shift) % n] for i in range(n)]
    wins = [(i - shift) % n in res["winners"] for i in range(n)]
    return scores, wins, game.turn // n


@app.command("eval")
def eval_cmd(
    bots: Annotated[
        str, typer.Option("-a", help="Comma-separated bot keys, one per seat (2-4; random and greedy are yardsticks)")
    ] = "merchant,greedy",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 100,
    workers: int = 8,
) -> None:
    """Bots play each other (seats rotated); the average score and the wins per bot are shown."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s) for s in range(games)], chunksize=2))
    table = Table(
        title=f"{games} games · {time.time() - started:.1f}s · "
        f"{statistics.mean(r[2] for r in results):.1f} rounds a game"
    )
    for col in ("seat", "bot", "mean", "best", "wins", "win %"):
        table.add_column(col)
    for i, key in enumerate(keys):
        column = [r[0][i] for r in results]
        wins = sum(1 for r in results if r[1][i])
        table.add_row(
            str(i + 1), key, f"{statistics.mean(column):.1f}", str(max(column)), str(wins), f"{100 * wins / games:.0f}"
        )
    console.print(table)
