"""Build a position for the task tests: tricks given as lists of cards, the leader of each trick named."""

from __future__ import annotations

from crew.game.cards import SUIT, trick_winner
from crew.game.tasks import Ctx, Trick


def position(n: int, tricks: list[tuple[int, list[int]]], captain: int = 0, final: bool | None = None) -> Ctx:
    """`tricks`: (leader, cards in playing order) for each finished trick. `final`: all tricks of the mission are
    done (default: when there are 40 // n of them)."""
    x = Ctx.new(n, captain)
    for idx, (leader, cards) in enumerate(tricks):
        plays = [((leader + i) % n, c) for i, c in enumerate(cards)]
        assert len(plays) == n
        winner = trick_winner(plays)
        x.tricks.append(Trick(idx, plays, winner))
        x.won_cards[winner].update(cards)
        x.won_idx[winner].append(idx)
        x.leads[leader].append(SUIT[cards[0]])
        for c in cards:
            x.unplayed.discard(c)
    x.final = len(x.tricks) == x.T if final is None else final
    return x


def by_winners(n: int, winners: list[int], captain: int = 0, final: bool | None = None) -> Ctx:
    """A position where the given seats won the tricks one after the other (the first trick is opened by seat 0,
    each next one by the previous winner): the winner plays a blue 9, the others low blue cards."""
    from crew.game.cards import BLUE, card

    tricks: list[tuple[int, list[int]]] = []
    leader = 0
    for w in winners:
        cards = []
        low = iter(range(1, 5))
        for i in range(n):
            seat = (leader + i) % n
            cards.append(card(BLUE, 9) if seat == w else card(BLUE, next(low)))
        tricks.append((leader, cards))
        leader = w
    return position(n, tricks, captain=captain, final=final)
