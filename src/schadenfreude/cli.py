from __future__ import annotations

import statistics
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Schadenfreude: bot matches")
console = Console()


def _play(args: tuple[tuple[str, ...], int]) -> tuple[list[int], list[bool], int]:
    from schadenfreude.bots import make_bot
    from schadenfreude.runner import play_game

    keys, seed = args
    n = len(keys)
    shift = seed % n  # rotate the seats so nobody always sits in the same place
    order = [keys[(shift + i) % n] for i in range(n)]
    game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed)
    res = game.result
    assert res is not None, "the game did not finish"
    scores = [res["scores"][(i - shift) % n] for i in range(n)]
    wins = [(i - shift) % n in res["winners"] for i in range(n)]
    return scores, wins, game.round


@app.command("eval")
def eval_cmd(
    bots: Annotated[
        str, typer.Option("-a", help="Comma-separated bot keys, one per seat (3-5; random and thumb are yardsticks)")
    ] = "schemer,thumb,thumb,random",
    games: Annotated[int, typer.Option("-n", help="Number of games")] = 200,
    workers: int = 8,
) -> None:
    """Bots play each other (seats rotated); wins, how often the game had no winner, and the mean final score."""
    keys = tuple(bots.split(","))
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_play, [(keys, s) for s in range(games)], chunksize=1))
    nobody = sum(1 for _, w, _ in results if not any(w))
    rounds = statistics.mean(r for _, _, r in results)
    table = Table(
        title=f"{games} games · {time.time() - started:.1f}s · {rounds:.1f} rounds a game · no winner in {nobody}"
    )
    for col in ("seat", "bot", "wins", "win %", "mean score", "busted %"):
        table.add_column(col)
    for i, key in enumerate(keys):
        wins = sum(1 for _, w, _ in results if w[i])
        busted = sum(1 for s, _, _ in results if s[i] > 40)
        table.add_row(
            str(i + 1),
            key,
            str(wins),
            f"{100 * wins / games:.0f}",
            f"{statistics.mean(s[i] for s, _, _ in results):.1f}",
            f"{100 * busted / games:.0f}",
        )
    console.print(table)
