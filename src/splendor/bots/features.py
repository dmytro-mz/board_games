"""What the Merchant looks at: a few numbers per player, read off a position (the board after a candidate action).

All of them come straight from the rules (points, bonuses, tokens, which face-up cards a player could pay for, how close
the others are, how far each noble is). `WEIGHTS` says how much each is worth; they were tuned by self-play
(`scripts/splendor/tune.py`), not by hand.
"""

from __future__ import annotations

from splendor.game.data import CARD_COST, CARD_POINTS, GOLD, N_GEMS, NOBLES
from splendor.game.engine import Game

NAMES = (
    "points",  # prestige points (nobles included)
    "points_sq",  # points squared / 15: the last points count for more
    "bonus",  # bonus gems: the engine
    "colors",  # colours with at least one bonus
    "gems",  # gem tokens in hand
    "gold",  # gold tokens in hand
    "noble",  # progress to the nobles on the table (squared per noble)
    "afford",  # cards (face-up and reserved) that can be paid for right now (at most three)
    "afford_pts",  # the most points one of those cards gives
    "reach",  # cards weighted by points and by how few tokens they still lack
    "discount",  # how much of the face-up cards' costs the bonuses already cover
    "reserved",  # cards in the hand
    "reserved_pts",  # points waiting in the hand
    "hoard",  # tokens above eight (they will have to be given back)
    "demand",  # bonuses in the colours the face-up cards ask for
    "tempo",  # points above 9: the closer to the end, the less an engine matters
)
N = len(NAMES)

WEIGHTS: tuple[float, ...] = (
    0.827,
    0.209,
    1.603,
    0.264,
    0.416,
    -0.009,
    1.6,
    0.076,
    0.283,
    0.292,
    0.644,
    -0.121,
    -0.024,
    -0.415,
    0.312,
    0.396,
)


def player_features(g: Game, seat: int) -> list[float]:
    p = g.players[seat]
    tok, bon, gold = p.tokens, p.bonus, p.tokens[GOLD]
    cards = [c for row in g.market for c in row if c is not None]
    hand = [r[0] for r in p.reserved]
    afford = 0
    best_pts = 0
    reach = 0.0
    disc = 0.0
    demand = [0] * N_GEMS
    for c in cards + hand:
        cost = CARD_COST[c]
        short = 0
        total = 0
        covered = 0
        for gem in range(N_GEMS):
            k = cost[gem]
            if k:
                demand[gem] += 1
                total += k
                d = bon[gem] if bon[gem] < k else k
                covered += d
                need = k - d
                if need > tok[gem]:
                    short += need - tok[gem]
        miss = short - gold if short > gold else 0
        pts = CARD_POINTS[c]
        if miss == 0:
            afford += 1
            if pts > best_pts:
                best_pts = pts
        reach += (pts + 0.6) / (1 + miss) ** 2
        disc += covered / total
    noble = 0.0
    for n in g.nobles:
        req = NOBLES[n]
        have = 0
        want = 0
        for gem in range(N_GEMS):
            want += req[gem]
            have += bon[gem] if bon[gem] < req[gem] else req[gem]
        noble += (have / want) ** 2
    gems = sum(tok) - gold
    total_tokens = gems + gold
    points = p.points
    return [
        points,
        points * points / 15.0,
        sum(bon),
        sum(1 for b in bon if b),
        gems,
        gold,
        noble,
        min(afford, 3),
        best_pts,
        reach / 4.0,
        disc / 4.0,
        len(p.reserved),
        sum(CARD_POINTS[r[0]] for r in p.reserved),
        max(0, total_tokens - 8),
        sum(bon[gem] * demand[gem] for gem in range(N_GEMS)) / 6.0,
        max(0, points - 9),
    ]


def value(g: Game, me: int, weights: tuple[float, ...] = WEIGHTS, blend: float = 0.0) -> float:
    """How good the position is for `me`: their numbers against those of the rivals (the strongest one, or with
    `blend` > 0 partly the average of them all)."""
    mine = player_features(g, me)
    diffs = [
        sum(w * (a - b) for w, a, b in zip(weights, mine, player_features(g, i), strict=True))
        for i in range(g.n)
        if i != me
    ]
    if blend:
        return (1 - blend) * min(diffs) + blend * sum(diffs) / len(diffs)
    return min(diffs)
