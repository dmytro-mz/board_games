from __future__ import annotations

import random
import time
from concurrent.futures import ProcessPoolExecutor
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

app = typer.Typer(add_completion=False, help="The Witcher Adventure Game: bot matches")
console = Console()


def _match(args: tuple[tuple[str, ...], int, bool]) -> tuple[tuple[str, ...], list[int], list[int], int]:
    from witcher.bots import make_bot
    from witcher.game.data import HERO_ORDER
    from witcher.runner import play_game

    keys, seed, epic = args
    heroes = random.Random(seed).sample(list(HERO_ORDER), len(keys))
    game = play_game([make_bot(k, seed * 7 + i) for i, k in enumerate(keys)], heroes, seed=seed, epic=epic)
    top = max(p["vp"] for p in game.P)
    return keys, [i for i, p in enumerate(game.P) if p["vp"] == top], [len(p["done"]) for p in game.P], game.round


@app.command("eval")
def eval_cmd(
    bots: Annotated[str, typer.Option("-a", help="Bot keys per seat, 2-4 (wolf, random)")] = "wolf,random",
    games: Annotated[int, typer.Option("-n", help="Number of games per seating order")] = 50,
    epic: Annotated[bool, typer.Option(help="Epic Adventuring: five quests")] = False,
    workers: int = 8,
) -> None:
    """Head-to-head matches, played from every seat order: win rate and quests per game (of one seat of that bot)."""
    keys = tuple(k.strip() for k in bots.split(",") if k.strip())
    if not 2 <= len(keys) <= 4:
        raise typer.BadParameter("give 2 to 4 bot keys")
    jobs = [(keys, s, epic) for s in range(games)] + [(keys[::-1], s, epic) for s in range(games)]
    started = time.time()
    with ProcessPoolExecutor(workers) as ex:
        results = list(ex.map(_match, jobs, chunksize=2))
    wins = {k: 0.0 for k in keys}
    quests = {k: 0 for k in keys}
    rounds = 0
    for order, winners, done, rnd in results:
        rounds += rnd
        for i in winners:
            wins[order[i]] += 1 / len(winners)
        for i, n in enumerate(done):
            quests[order[i]] += n
    table = Table(
        title=f"{len(results)} games · {time.time() - started:.1f}s · mean {rounds / len(results):.1f} rounds"
    )
    for col in ("bot", "win rate", "quests/game"):
        table.add_column(col)
    for k in dict.fromkeys(keys):
        seats = keys.count(k) * len(results)
        table.add_row(k, f"{wins[k] / seats:.3f}", f"{quests[k] / seats:.2f}")
    console.print(table)
