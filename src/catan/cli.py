from __future__ import annotations

import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="Catan: bot matches")
console = Console()


def _match(args: tuple[list[str], str, int]) -> tuple[list[str], int, list[int], int]:
    """(bot per seat, winning seat, points per seat, turns) for one game; seats rotate with the seed."""
    from catan.bots import make_bot
    from catan.runner import play_game

    keys, layout, seed = args
    n = len(keys)
    order = keys[seed % n :] + keys[: seed % n]
    game = play_game([make_bot(k, seed * 10 + i) for i, k in enumerate(order)], layout, seed)
    assert game.result is not None
    return order, game.result.winner, game.result.points, game.turn


@app.command("eval")
def eval_cmd(
    bots: Annotated[str, typer.Option("-a", help="3 or 4 bots, e.g. governor,trader,homesteader")] = (
        "governor,trader,homesteader,random"
    ),
    games: Annotated[int, typer.Option("-n", help="Games per layout")] = 200,
    layouts: Annotated[
        str, typer.Option("-l", help="beginner, variable and/or Seafarers scenarios (new_shores[:variable], …)")
    ] = "beginner,variable",
    workers: int = 8,
) -> None:
    """Bot tables with rotating seats: win share and average points per bot, game length."""
    keys = [k.strip() for k in bots.split(",") if k.strip()]
    if not 3 <= len(keys) <= 4:
        raise typer.BadParameter("give 3 or 4 bots")
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        for layout in [x.strip() for x in layouts.split(",")]:
            wins: dict[str, float] = {}
            points: dict[str, float] = {}
            seats: dict[str, int] = {}
            turns = 0
            for order, winner, pts, n_turns in ex.map(_match, [(keys, layout, s) for s in range(games)]):
                turns += n_turns
                for i, k in enumerate(order):
                    seats[k] = seats.get(k, 0) + 1
                    points[k] = points.get(k, 0) + pts[i]
                    wins[k] = wins.get(k, 0) + (i == winner)
            table = Table(title=f"{layout} · {games} games · {turns / games:.0f} turns per game")
            for col in ("bot", "win share", "avg points"):
                table.add_column(col)
            for k in dict.fromkeys(keys):
                table.add_row(k, f"{wins[k] / seats[k]:.0%}", f"{points[k] / seats[k]:.1f}")
            console.print(table)
    console.print(f"{time.time() - started:.0f}s")
