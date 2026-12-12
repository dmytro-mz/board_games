from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Blokus: bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int, bool]) -> list[int]:
    from blokus.bots import make_bot
    from blokus.game.engine import variant_for
    from blokus.runner import play_game

    keys, seed, teams = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always goes first
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], variant_for(n, teams))
    assert game.result is not None
    out = [0] * n
    for grp in game.result["groups"]:
        for seat in grp["seats"]:
            out[(shift + seat) % n] = grp["total"]
    return out


@app.command("eval")
def eval_cmd(
    bots: Annotated[
        str, typer.Option("-a", help="Comma-separated bot keys, one per seat (2-4; random and greedy are yardsticks)")
    ] = "tactician,greedy,greedy,random",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 40,
    teams: Annotated[bool, typer.Option(help="Four players: seats 1+3 against 2+4")] = False,
    workers: int = 8,
) -> None:
    """Bots play each other and the average score per seat is shown."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s, teams) for s in range(games)], chunksize=2))
    table = Table(title=f"{games} games · {time.time() - started:.1f}s")
    for col in ("seat", "bot", "mean", "best", "wins"):
        table.add_column(col)
    for i, key in enumerate(keys):
        column = [r[i] for r in results]
        wins = sum(1 for r in results if r[i] == max(r))
        table.add_row(str(i + 1), key, f"{statistics.mean(column):.1f}", str(max(column)), str(wins))
    console.print(table)
