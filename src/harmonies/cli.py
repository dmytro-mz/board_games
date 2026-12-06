from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Harmonies — bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int, str, bool]) -> list[int]:
    from harmonies.bots import make_bot
    from harmonies.runner import play_game

    keys, seed, side, spirits = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always goes first
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed=seed, side=side, spirits=spirits)
    assert game.result is not None
    out = [0] * n
    for i, s in enumerate(game.result["scores"]):
        out[(shift + i) % n] = s["total"]
    return out


@app.command("eval")
def eval_cmd(
    bots: Annotated[str, typer.Option("-a", help="Comma-separated bot keys, one per seat (1-4)")] = "gardener,sprout",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 50,
    side: Annotated[str, typer.Option(help="Personal board side, A or B")] = "A",
    spirits: Annotated[bool, typer.Option(help="Play with Nature's Spirit cards")] = False,
    workers: int = 8,
) -> None:
    """Bots play each other (or alone, with a single key) and the average score per seat is shown."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s, side, spirits) for s in range(games)], chunksize=2))
    table = Table(title=f"{games} games · side {side} · {time.time() - started:.1f}s")
    for col in ("seat", "bot", "mean", "best", "wins"):
        table.add_column(col)
    for i, key in enumerate(keys):
        column = [r[i] for r in results]
        wins = sum(1 for r in results if r[i] == max(r))
        table.add_row(str(i + 1), key, f"{statistics.mean(column):.1f}", str(max(column)), str(wins))
    console.print(table)
