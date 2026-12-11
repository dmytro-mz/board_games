from __future__ import annotations

import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="The Lord of the Rings: Duel for Middle-earth: bot matches")
console = Console()


def _match(args: tuple[str, str, int]) -> tuple[int | None, str, int]:
    from lotrduel.bots import make_bot
    from lotrduel.runner import play_game

    fellowship, sauron, seed = args
    game = play_game([make_bot(fellowship, seed * 2), make_bot(sauron, seed * 2 + 1)], seed=seed)
    assert game.over
    return game.winner, game.win_reason, game.turn


@app.command("eval")
def eval_cmd(
    bots: Annotated[str, typer.Option("-a", help="Two bot keys: the Fellowship, then Sauron")] = "ranger,strider",
    games: Annotated[int, typer.Option("-n", help="Number of games per side assignment")] = 200,
    workers: int = 8,
) -> None:
    """Head-to-head matches, each pairing played from both sides: win rate per bot and how the games ended."""
    keys = [k.strip() for k in bots.split(",") if k.strip()]
    if len(keys) != 2:
        raise typer.BadParameter("give exactly two bot keys")
    jobs = [(keys[0], keys[1], s) for s in range(games)] + [(keys[1], keys[0], s) for s in range(games)]
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_match, jobs, chunksize=8))
    wins = {keys[0]: 0.0, keys[1]: 0.0}
    endings: dict[str, int] = {}
    for i, (winner, reason, _turns) in enumerate(results):
        names = (keys[0], keys[1]) if i < games else (keys[1], keys[0])
        if winner is None:
            wins[keys[0]] += 0.5
            wins[keys[1]] += 0.5
        else:
            wins[names[winner]] += 1
        endings[reason.split(":")[0].split(" (")[0]] = endings.get(reason.split(":")[0].split(" (")[0], 0) + 1
    mean_turns = sum(r[2] for r in results) // len(results)
    table = Table(title=f"{2 * games} games · {time.time() - started:.1f}s · mean {mean_turns} turns")
    for col in ("bot", "win rate"):
        table.add_column(col)
    for k in keys:
        table.add_row(k, f"{wins[k] / (2 * games):.3f}")
    console.print(table)
    for reason, n in sorted(endings.items(), key=lambda kv: -kv[1]):
        console.print(f"  {n:5d}  {reason}")
