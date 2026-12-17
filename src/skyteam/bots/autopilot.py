"""Autopilot: a bot that fills one Sky Team seat. It sees what a human in that seat sees (`Game.view(seat)`) and the
legal moves `Game.options(seat)` offers, and answers with an action dict. It does not look at the partner's dice.

How it plays: it scores every (die, space) pair with a simple model of the cockpit (keep the plane level, make the
Engines total hit the number of spaces it wants to advance, clear the airplanes in the way, deploy gear, flaps and
brakes, earn coffee) and picks the best assignment of its whole hand. The Axis and Engines scores are averaged over
the partner's die when it is not placed yet. It places the dice that matter least first, so that the Axis and the
Engines dice can react to what the partner has put down. It never opens a Reroll, never uses a Special Ability
and answers a Reroll or a Working Together offer in the simplest legal way; it is a sparring partner, not an expert.
"""

from __future__ import annotations

import random
from typing import Any

from skyteam.game.engine import SEATS, Game, other

COFFEE_COST = 1.2
MANDATORY = 1000.0  # the Axis and the Engines must be filled: always part of the plan
LOSS = -1000.0
SPARE_ROUNDS = 0  # rounds to keep spare when planning how fast to advance (0 measured best)
TOP = 8  # spaces tried per die when searching the assignment


def _axis_penalty(v: dict[str, Any], axis: int) -> float:
    if abs(axis) >= 3:
        return LOSS
    pen = -(80.0 if v["final"] else 8.0) * abs(axis)
    want, _ = _want_moves(v)
    for step in range(1, 3):
        allowed = v["scenario"]["turns"].get(str(v["position"] + step))
        if allowed is not None and axis not in allowed:
            pen -= 60.0 if step <= want else 12.0
    return pen


def _want_moves(v: dict[str, Any]) -> tuple[int, int]:
    """(spaces to advance this round, spaces that are safe to advance), from the Approach Track."""
    last = v["scenario"]["length"] - 1
    pos = v["position"]
    left = last - pos
    safe = 0
    for i in range(2):
        if pos + i >= last or v["planes"][pos + i]:
            break
        safe += 1
    rounds = max(1, 7 - v["round"] - SPARE_ROUNDS)  # rounds that can still advance, this one included, minus spares
    return min(2, -(-left // rounds) if left > 0 else 0, safe), safe


def _engine_penalty(v: dict[str, Any], total: int, diff: int) -> float:
    pen = 0.0
    if "leak" in [m["key"] for m in v["scenario"]["modules"]]:
        pen -= 3.0 * (diff + 1)
    if v["final"]:
        return pen - 100.0 * max(0, total - v["brakeLimit"] + 1)
    moves = 0 if total <= v["blue"] else 1 if total <= v["orange"] else 2
    want, safe = _want_moves(v)
    if moves > safe:
        return LOSS
    pen -= 60.0 * abs(moves - want)
    axis_set = v["slots"]["axis_pilot"]["die"] is not None and v["slots"]["axis_copilot"]["die"] is not None
    for step in range(1, moves + 1):
        allowed = v["scenario"]["turns"].get(str(v["position"] + step))
        if allowed is not None and v["axis"] not in allowed:
            pen += LOSS if axis_set else -40.0
    return pen


def _score(v: dict[str, Any], seat: str, val: int, slot_id: str, delta: int) -> float:
    """How good it is to put a die showing `val` (already adjusted by `delta` Coffee) on this space."""
    slot = v["slots"][slot_id]
    kind = slot["kind"]
    modules = [m["key"] for m in v["scenario"]["modules"]]
    score = -(0.5 if v["coffee"] >= 3 else COFFEE_COST) * abs(delta)
    if kind in ("axis", "engine"):
        mine = val
        partner = v["slots"][f"{kind}_{other(seat)}"]["die"]
        guesses = [partner["value"]] if partner else range(1, 7)
        total = 0.0
        for pv in guesses:
            if kind == "axis":
                diff = (pv - mine) if seat == "pilot" else (mine - pv)  # the Co-Pilot's die pulls to the right
                total += _axis_penalty(v, v["axis"] + diff)
            else:
                total += _engine_penalty(v, mine + pv + v["windSpeed"], abs(mine - pv))
        return score + MANDATORY + total / len(guesses)
    if kind == "radio":
        idx = v["position"] + val - 1
        if idx < len(v["planes"]) and v["planes"][idx]:
            nearest = next(i for i in range(v["position"], len(v["planes"])) if v["planes"][i])
            if idx == v["position"]:  # the airplane in the way right now
                return score + 30.0
            return score + (18.0 if idx == nearest else 10.0)
        return score - 2.0
    if kind == "gear":  # lowering the gear slows the plane: later, unless it has arrived
        arrived = v["position"] == v["scenario"]["length"] - 1
        return score + (12.0 if arrived else min(12.0, 2.0 + 2.5 * (v["round"] - 1)))
    if kind == "flaps":  # four in order with specific values: start early
        return score + min(18.0, 11.0 + 1.5 * (v["round"] - 1))
    if kind == "brake":
        return score + min(18.0, 9.0 + 2.0 * (v["round"] - 1))
    if kind == "conc":
        return score + (3.0 if v["coffee"] < 3 else 0.0)
    if kind == "kerosene":
        return score + 6.0 + 3.5 * (6 - val)
    if kind == "ice":
        return score + 7.0
    if kind == "intern":
        return score + (5.0 if v["interns"] else 0.0)
    return score - 1.0 if "kerosene" in modules else score


class Autopilot:
    def __init__(self, seed: int = 0) -> None:
        self.rng = random.Random(seed)

    # ------------------------------------------------------------------ the one entry point
    def act(self, seat: str, view: dict[str, Any], options: dict[str, list[Any]]) -> dict[str, Any] | None:
        """The action this seat takes now, or None when it has to wait for its partner (or for a human's move)."""
        if view["result"] is not None:
            return None
        if view["phase"] == "discuss":
            return self._discuss(seat, view)
        if view["reroll"]:
            return None if view["reroll"]["picked"][seat] else self._reroll_pick(seat, view, options)
        if view["swap"]:
            return self._answer_swap(seat, view, options) if view["swap"]["seat"] != seat else None
        token = view["pendingToken"]
        if token:
            return self._token(seat, view, options) if token["seat"] == seat else None
        mine = view["dice"][seat]
        wild = any(d.get("wild") for d in mine)
        if view["turn"] != seat and not wild:
            return None
        if view["rerolls"] > 0 and view["turn"] == seat and self._doomed(seat, view, options):
            return {"t": "reroll_open"}
        return self._place(seat, view, options, wild_only=view["turn"] != seat)

    # ------------------------------------------------------------------ the phases
    def _discuss(self, seat: str, view: dict[str, Any]) -> dict[str, Any] | None:
        if not view["ready"][seat]:
            return {"t": "ready"}
        if view["dirty"] and not view["clearVotes"][seat] and view["clearVotes"][other(seat)]:
            return {"t": "clear"}
        return None

    def _doomed(self, seat: str, view: dict[str, Any], options: dict[str, list[Any]]) -> bool:
        """Is there no way left to fill the Axis or Engines without crashing, spinning or running out of fuel?"""
        return any(
            view["slots"][slot]["kind"] in ("axis", "engine") and sc < MANDATORY + LOSS / 2
            for _, slot, _, sc in self._plan(seat, view, options)
        )

    def _reroll_pick(self, seat: str, view: dict[str, Any], options: dict[str, list[Any]]) -> dict[str, Any]:
        """Roll again the dice that have no good use (and the ones that doom the Axis or Engines); keep the rest."""
        plan = {die: (slot, sc) for die, slot, _, sc in self._plan(seat, view, options)}
        again = []
        for d in view["dice"][seat]:
            slot, sc = plan.get(d["id"], (None, -1e9))
            mandatory = slot is not None and view["slots"][slot]["kind"] in ("axis", "engine")
            if sc < (MANDATORY + LOSS / 2 if mandatory else 6.0):
                again.append(d["id"])
        return {"t": "reroll_pick", "dice": again}

    def _token(self, seat: str, view: dict[str, Any], options: dict[str, list[Any]]) -> dict[str, Any] | None:
        value = view["pendingToken"]["value"]
        slots = options["token"]
        if not slots:
            return None
        best = max(slots, key=lambda sid: (_score(view, seat, value, sid, 0), self.rng.random()))
        return {"t": "token", "slot": best}

    def _answer_swap(self, seat: str, view: dict[str, Any], options: dict[str, list[Any]]) -> dict[str, Any] | None:
        """Offer the die the plan values least."""
        plan = self._plan(seat, view, options)
        mine = view["dice"][seat]
        if not mine:
            return None
        worst = min(mine, key=lambda d: next((s for dd, _, _, s in plan if dd == d["id"]), -1e9))
        return {"t": "swap_answer", "die": worst["id"]}

    def _place(
        self, seat: str, view: dict[str, Any], options: dict[str, list[Any]], wild_only: bool
    ) -> dict[str, Any] | None:
        plan = self._plan(seat, view, options)
        wild_ids = {d["id"] for d in view["dice"][seat] if d.get("wild")}
        legal = {(o["die"], o["slot"], o["coffee"]) for o in options["place"]}
        mandatory = ("axis", "engine")
        order: list[tuple[Any, ...]] = []
        for die, slot, delta, sc in plan:
            if wild_only and die not in wild_ids:
                continue
            kind = view["slots"][slot]["kind"]
            informed = kind in mandatory and view["slots"][f"{kind}_{other(seat)}"]["die"] is not None
            # Gear and Flaps move the Aerodynamics markers: put them down only once the Engines have resolved.
            late = kind in ("gear", "flaps") and view["speed"] is None
            want, _ = _want_moves(view)
            turn_ahead = any(str(view["position"] + k) in view["scenario"]["turns"] for k in range(1, want + 1))
            val = next(d["value"] for d in view["dice"][seat] if d["id"] == die) + delta
            # clearing the airplane in the way comes before the Engines: the plane may then move this round
            clears = kind == "radio" and val == 1 and view["planes"][view["position"]] > 0
            order.append(
                (
                    late,
                    not clears,
                    kind not in mandatory,
                    not informed,
                    (kind == "engine") == turn_ahead,
                    -sc,
                    die,
                    slot,
                    delta,
                )
            )
        for *_, die, slot, delta in sorted(order, key=lambda t: t[:7]):
            if (die, slot, delta) in legal:
                return {"t": "place", "die": die, "slot": slot, "coffee": delta}
        # the plan found nothing placeable: play the best legal move there is
        best = None
        for o in options["place"]:
            if wild_only and o["die"] not in wild_ids:
                continue
            die = next(d for d in view["dice"][seat] if d["id"] == o["die"])
            sc = _score(view, seat, die["value"] + o["coffee"], o["slot"], o["coffee"])
            if best is None or sc > best[0]:
                best = (sc, o)
        return {"t": "place", **best[1]} if best else None

    # ------------------------------------------------------------------ planning the whole hand
    def _plan(
        self, seat: str, view: dict[str, Any], options: dict[str, list[Any]]
    ) -> list[tuple[int, str, int, float]]:
        """The best assignment of the seat's dice to distinct spaces: [(die id, space id, coffee, score)]."""
        dice = {d["id"]: d["value"] for d in view["dice"][seat]}
        cand: dict[int, dict[str, tuple[float, int]]] = {did: {} for did in dice}
        for o in options["place"]:
            sc = _score(view, seat, dice[o["die"]] + o["coffee"], o["slot"], o["coffee"])
            old = cand[o["die"]].get(o["slot"])
            if old is None or sc > old[0]:
                cand[o["die"]][o["slot"]] = (sc, o["coffee"])
        ranked = {
            did: sorted(((sc, sid, c) for sid, (sc, c) in slots.items()), reverse=True)[:TOP]
            for did, slots in cand.items()
        }
        ids = sorted(ranked, key=lambda d: len(ranked[d]))
        best: tuple[float, list[tuple[int, str, int, float]]] = (-1e18, [])

        def walk(i: int, used: set[str], coffee: int, total: float, chosen: list[tuple[int, str, int, float]]) -> None:
            nonlocal best
            if i == len(ids):
                if total > best[0]:
                    best = (total, list(chosen))
                return
            did = ids[i]
            for sc, sid, c in ranked[did]:
                if sid in used or coffee + abs(c) > view["coffee"]:
                    continue
                used.add(sid)
                chosen.append((did, sid, c, sc))
                walk(i + 1, used, coffee + abs(c), total + sc, chosen)
                chosen.pop()
                used.discard(sid)
            walk(i + 1, used, coffee, total - 50.0, chosen)  # this die finds no space

        walk(0, set(), 0, 0.0, [])
        return best[1]


def play_game(scenario: str, seed: int, abilities: list[str] | None = None) -> Game:
    """Two Autopilots fly one scenario to the end (tests and `scripts/skyteam/bot_eval.py`). When nobody can move
    the flight is left unfinished (`result is None`)."""
    game = Game(scenario, seed, abilities)
    bots = {seat: Autopilot(seed * 2 + i) for i, seat in enumerate(SEATS)}
    for _ in range(2000):
        if game.result is not None:
            break
        for seat in SEATS:
            action = bots[seat].act(seat, game.view(seat), game.options(seat))
            if action is not None:
                game.apply(seat, action)
                break
        else:
            break
    return game
