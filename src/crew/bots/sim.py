"""What a bot imagines: hands consistent with everything it has seen, and games played out to the end.

A bot only has its own view (`Attempt.view`): its hand, the tricks, the tasks, the sonar cards. `sample_hands` deals the
unseen cards to the other seats so that nothing contradicts what was revealed (a colour a crew member did not follow
is not in their hand; a sonar card says "no higher / lower / other card of that colour"). `rollout` then plays the
mission out with a cooperative rule of thumb. Averaging many of those tells which card is best.
"""

from __future__ import annotations

import random
from typing import Any

from crew.game.cards import SUB, SUIT, VALUE, YELLOW, card, trick_winner
from crew.game.engine import Play
from crew.game.tasks import BY_ID, DONE, WAIT, Ctx, Task, Trick

Y5 = card(YELLOW, 5)


# ---------------------------------------------------------------------- imagining the unseen
def _played(view: dict[str, Any]) -> list[int]:
    return [c for tr in view["tricks"] for _, c in tr["plays"]] + [c for _, c in view["trick"]["plays"]]


def _voids(view: dict[str, Any]) -> list[set[int]]:
    """Per seat, the suits it showed it does not hold (it did not follow the suit that was led)."""
    voids: list[set[int]] = [set() for _ in range(view["n"])]
    rows = [tr["plays"] for tr in view["tricks"]] + [view["trick"]["plays"]]
    for plays in rows:
        if not plays:
            continue
        led = SUIT[plays[0][1]]
        for seat, c in plays[1:]:
            if SUIT[c] != led:
                voids[seat].add(led)
    return voids


def _forbidden(view: dict[str, Any], seat: int) -> set[int]:
    """Cards a seat cannot hold because of what its sonar cards announced."""
    out: set[int] = set()
    for cm in view["comms"]:
        if cm["seat"] != seat or cm["pos"] is None:
            continue
        c = cm["card"]
        for other in range(40):
            if (
                other != c
                and SUIT[other] == SUIT[c]
                and (
                    cm["pos"] == "only"
                    or (cm["pos"] == "high" and VALUE[other] > VALUE[c])
                    or (cm["pos"] == "low" and VALUE[other] < VALUE[c])
                )
            ):
                out.add(other)
    return out


def sample_hands(view: dict[str, Any], seat: int, rng: random.Random) -> list[list[int]]:
    n = view["n"]
    mine = set(view["hand"])
    played = set(_played(view))
    known: list[set[int]] = [set() for _ in range(n)]
    for cm in view["comms"]:
        if cm["seat"] != seat and cm["card"] not in played:
            known[cm["seat"]].add(cm["card"])
    pool = [c for c in range(40) if c not in mine and c not in played and not any(c in k for k in known)]
    voids, forbid = _voids(view), [_forbidden(view, s) for s in range(n)]
    need = {s: view["sizes"][s] - len(known[s]) for s in range(n) if s != seat}
    for attempt in range(30):
        strict = attempt < 25
        rng.shuffle(pool)
        eligible = {
            c: [s for s in need if not strict or (SUIT[c] not in voids[s] and c not in forbid[s])] for c in pool
        }
        order = sorted(pool, key=lambda c: (len(eligible[c]), rng.random()))
        room = dict(need)
        hands = {s: set(known[s]) for s in need}
        ok = True
        for c in order:
            choices = [s for s in eligible[c] if room[s] > 0]
            if not choices:
                ok = False
                break
            # weight by how many cards a seat still needs, so the fills stay balanced
            s = rng.choices(choices, weights=[room[x] for x in choices])[0]
            hands[s].add(c)
            room[s] -= 1
        if ok:
            out = [sorted(hands[s]) if s != seat else sorted(mine) for s in range(n)]
            return out
    # contradictory info (should not happen): deal without constraints
    rng.shuffle(pool)
    out = []
    for s in range(n):
        if s == seat:
            out.append(sorted(mine))
        else:
            h = set(known[s])
            while len(h) < view["sizes"][s]:
                h.add(pool.pop())
            out.append(sorted(h))
    return out


def build_play(view: dict[str, Any], hands: list[list[int]], only: set[int] | None = None) -> Play:
    """A `Play` standing exactly where the view says, with `hands` for the seats."""
    from crew.game.missions import mission

    n = view["n"]
    pl = Play(n, [list(h) for h in hands], view["captain"], mission(view["mission"]).rule)
    x: Ctx = pl.ctx
    for tr in view["tricks"]:
        trick = Trick(tr["idx"], [tuple(p) for p in tr["plays"]], tr["winner"])  # type: ignore[arg-type]
        x.tricks.append(trick)
        x.won_cards[trick.winner].update(trick.cards)
        x.won_idx[trick.winner].append(trick.idx)
        x.leads[trick.plays[0][0]].append(SUIT[trick.plays[0][1]])
        for _, c in trick.plays:
            x.unplayed.discard(c)
    pl.cur = [tuple(p) for p in view["trick"]["plays"]]  # type: ignore[misc]
    for _seat, c in pl.cur:
        x.unplayed.discard(c)
    if pl.cur:
        x.leads[pl.cur[0][0]].append(SUIT[pl.cur[0][1]])
    x.final = len(x.tricks) == pl.T
    if x.tricks:
        pl.first_winner = x.tricks[0].winner
    pl.current = (
        view["current"] if view["current"] is not None else (pl.cur[-1][0] + 1) % n if pl.cur else view["captain"]
    )
    entries: list[tuple[int, Task]] = []
    state: list[int] = []
    for row in view["tasks"]:
        if row["owner"] is None or (only is not None and row["id"] not in only):
            continue
        task = BY_ID[row["id"]]
        if task.prediction:
            guess = row.get("x")
            if not isinstance(guess, int):
                continue  # somebody else's secret number: leave that task out
            x.pred[task.id] = guess
        entries.append((row["owner"], task))
        state.append(row["status"])
    pl.entries, pl.state = entries, state
    return pl


# ---------------------------------------------------------------------- the rule of thumb
def _streak(won: list[int], idx: int) -> int:
    s, i = 0, idx - 1
    ms = set(won)
    while i in ms:
        s += 1
        i -= 1
    return s


def _exact_urge(w: int, k: int, r: int) -> float:
    if w >= k:
        return -1.0
    ratio = (k - w) / max(1, r)
    return 1.0 if ratio >= 1 else ratio * 1.2 - 0.3


def urge(task: Task, owner: int, pl: Play, plays: list[tuple[int, int]]) -> float:
    """How much `owner` gains from winning a trick made of `plays` (negative: it would hurt them)."""
    x, p, k = pl.ctx, task.p, task.kind
    idx, T = len(x.tricks), pl.T
    r = T - idx
    won = x.won_idx[owner]
    w = len(won)
    cards = [c for _, c in plays]
    if k == "pos":
        kind, kk = p["kind"], p.get("k", 0)
        if kind == "first":
            return 1.0 if idx < kk else 0.0
        if kind == "none_first":
            return -1.0 if idx < kk else 0.0
        if kind == "last":
            return 1.0 if idx == T - 1 else 0.0
        if kind == "first_last":
            return 1.0 if idx in (0, T - 1) else 0.0
        if kind == "only_first":
            return 1.0 if idx == 0 else -1.0
        if kind == "only_last":
            return 1.0 if idx == T - 1 else -1.0
        if kind == "exact":
            return _exact_urge(w, kk, r)
        if kind == "run":
            s = _streak(won, idx)
            return 0.0 if s >= kk else 1.0 if s else 0.4 if r >= kk else 0.0
        if kind == "exact_run":
            if w == 0:
                return 0.4 if r >= kk else 0.0
            if w >= kk:
                return -1.0
            return 1.0 if idx - 1 in won else -1.0
        if kind == "not_consec":
            return -1.0 if idx - 1 in won else 0.0
    if k == "pred":
        guess = x.pred.get(task.id)
        return 0.0 if guess is None else _exact_urge(w, guess, r)
    if k == "cmp":
        mode = p["mode"]
        cap = len(x.won_idx[x.captain])
        if mode in ("gt_each", "gt_sum"):
            return 0.5
        if mode == "lt_each":
            return -0.5
        if mode == "gt_cap":
            return 0.5 if w <= cap else 0.0
        if mode == "lt_cap":
            return -0.5
        return 0.4 if w < cap else -0.4
    if k == "count":
        total = 0.0
        for cs, mode, need in p["terms"]:
            inside = sum(1 for c in cards if c in cs)
            if not inside:
                continue
            lo = len(x.won_cards[owner] & cs)
            if mode == "ge":
                total += 0.0 if lo >= need else 0.8 * inside
            elif lo >= need:
                total -= 1.0 * inside
            else:
                total += 0.8 * inside if lo + inside <= need else -1.0
        return total
    if k == "event":
        if len(plays) == pl.n and any(s == owner for s, _ in plays):
            from crew.game.tasks import _EVENTS  # the same test the judge uses

            tr = Trick(idx, list(plays), owner)
            if _EVENTS[p["ev"]](tr, owner, p, x):
                return 1.5
        return 0.0
    if k == "same":
        a, b = p["suits"]
        ca, cb = (
            len([c for c in x.won_cards[owner] if SUIT[c] == a]),
            len([c for c in x.won_cards[owner] if SUIT[c] == b]),
        )
        score = 0.0
        if any(SUIT[c] == a for c in cards) and ca <= cb:
            score += 0.5
        if any(SUIT[c] == b for c in cards) and cb <= ca:
            score += 0.5
        return score
    if k == "more":
        a, b = p["suits"]
        return 0.5 * sum(1 for c in cards if SUIT[c] == a) - 0.5 * sum(1 for c in cards if SUIT[c] == b)
    return 0.0


def _rule_urge(pl: Play, winner: int, plays: list[tuple[int, int]]) -> float:
    x = pl.ctx
    if pl.rule in ("nines", "ones"):
        value = 9 if pl.rule == "nines" else 1
        counts = [sum(1 for c in cs if SUIT[c] != SUB and VALUE[c] == value) for cs in x.won_cards]
        counts[winner] += sum(1 for _, c in plays if SUIT[c] != SUB and VALUE[c] == value)
        return -50.0 if max(counts) - min(counts) >= 2 else 0.0
    if pl.rule == "no_lead":
        # the winner opens the next trick: with nothing but pink cards and submarines left that loses the mission
        rest = [c for c in pl.hands[winner] if all(c != x for _, x in plays)]
        if rest and all(SUIT[c] in (2, SUB) for c in rest):
            return -50.0
    if pl.rule == "first_ahead" and pl.first_winner is not None:
        mine = len(x.won_idx[pl.first_winner])
        theirs = max(len(x.won_idx[o]) for o in range(pl.n) if o != pl.first_winner)
        if winner == pl.first_winner:
            return 1.0
        return -50.0 if mine - theirs < 2 else 0.0
    return 0.0


def trick_value(pl: Play, winner: int, plays: list[tuple[int, int]]) -> float:
    total = _rule_urge(pl, winner, plays)
    for owner, task in pl.entries:
        if owner == winner:
            total += urge(task, owner, pl, plays)
    return total


def _lead_penalty(pl: Play, seat: int, c: int) -> float:
    if pl.rule == "no_lead" and SUIT[c] in (2, SUB):
        return -50.0
    return sum(-30.0 for o, t in pl.entries if o == seat and t.kind == "lead" and SUIT[c] in t.p["suits"])


def _y5_penalty(pl: Play, seat: int, c: int) -> float:
    if pl.rule != "yellow5":
        return 0.0
    last_spot = len(pl.ctx.tricks) == pl.T - 1 and len(pl.cur) == pl.n - 1
    if c == Y5:
        return 0.0 if last_spot else -50.0
    return -50.0 if last_spot and Y5 in pl.hands[seat] else 0.0


def choose(pl: Play, seat: int, rng: random.Random) -> int:
    """The cooperative rule of thumb every imagined crew member plays by: pick the card that leaves the trick
    standing best for the crew's tasks, and spend low cards when nothing is at stake."""
    legal = pl.legal(seat)
    if len(legal) == 1:
        return legal[0]
    cur = pl.cur
    cand = {legal[0], legal[-1]}
    if cur:
        lead = SUIT[cur[0][1]]
        beating = [c for c in legal if trick_winner([*cur, (seat, c)]) == seat]
        losing = [c for c in legal if c not in beating]
        if beating:
            cand.add(min(beating, key=lambda c: (SUIT[c] == SUB, VALUE[c])))
        if losing:
            cand.add(max(losing, key=lambda c: (SUIT[c] == lead, VALUE[c])))
            cand.add(min(losing, key=lambda c: (SUIT[c] == SUB, VALUE[c])))
    else:
        for su in {SUIT[c] for c in legal}:
            suit_cards = [c for c in legal if SUIT[c] == su]
            cand.add(suit_cards[-1])
            cand.add(suit_cards[0])
    best, best_v = legal[0], -1e9
    for c in sorted(cand):
        plays = [*cur, (seat, c)]
        if len(plays) == pl.n:
            win = trick_winner(plays)
            v = trick_value(pl, win, plays)
        elif cur:
            v = trick_value(pl, trick_winner(plays), plays)
        else:
            # leading: how likely this card wins, judged on the cards in the other hands
            beaten = any(
                (SUIT[o] == SUIT[c] and VALUE[o] > VALUE[c]) or (SUIT[o] == SUB and SUIT[c] != SUB)
                for s in range(pl.n)
                if s != seat
                for o in pl.hands[s]
            )
            v = trick_value(pl, seat, plays) * (0.2 if beaten else 0.9)
        v += _lead_penalty(pl, seat, c) if not cur else 0.0
        v += _y5_penalty(pl, seat, c)
        v -= 0.03 * VALUE[c] + (0.05 if SUIT[c] == SUB else 0.0) + rng.random() * 0.004
        if v > best_v:
            best, best_v = c, v
    return best


def rollout(pl: Play, rng: random.Random) -> float:
    """Play the mission out; 1 for a win, a small score by progress for a loss or an unfinished game."""
    while pl.verdict is None:
        seat = pl.current
        if not pl.hands[seat]:
            break
        pl.play(seat, choose(pl, seat, rng))
    if pl.verdict == "won":
        return 1.0
    return 0.25 * sum(1 for s in pl.state if s == DONE) / max(1, len(pl.state)) if pl.verdict != "lost" else 0.0


def progress(pl: Play) -> float:
    return sum(1 for s in pl.state if s == DONE) / max(1, len(pl.state)) if pl.state else 0.0


def _unused() -> None:  # keep the import for type checkers
    _ = WAIT
