"""Scoring: the 20 wildlife scoring cards (A-D for each animal) plus the Family card, habitat corridors and the
corridor majorities. Pure functions of a board.

Wildlife cards take `tokens`, a map from hex to the animal standing on it. Habitat scoring takes `edges`, a map from
hex to the six edge terrains of the tile there (in direction order, see tiles.py).

Readings of the rulebook that need a decision (the card images leave them open) are marked "reading" below and
listed in src/cascadia/CLAUDE.md.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable

from cascadia.game.tiles import DIRS, TERRAINS, Hex, neighbors

CARD_LETTERS = ("A", "B", "C", "D")
FAMILY = "F"  # the Family Variant card, the same for every animal

# --------------------------------------------------------------------------------------------- the tables on the cards
BEAR_A = (0, 4, 11, 19, 27)  # by number of pairs; the card stops at four pairs (reading: more pairs add nothing)
BEAR_B_GROUP = 10  # per group of exactly three
BEAR_C = {1: 2, 2: 5, 3: 8}  # by group size
BEAR_C_BONUS = 3  # one group of each of the three sizes
BEAR_D = {2: 5, 3: 8, 4: 13}
ELK_A = {1: 2, 2: 5, 3: 9, 4: 13}  # straight lines
ELK_B = {1: 2, 2: 5, 3: 9, 4: 13}  # single, pair, triangle, rhombus
ELK_C = (0, 2, 4, 7, 10, 14, 18, 23, 28)  # by group size, 8 or more scores 28
ELK_D = (0, 2, 5, 8, 12, 16, 21)  # by number of elk in a ring formation
SALMON_A = (0, 2, 5, 8, 12, 16, 20, 25)  # by run length, 7 or more scores 25
SALMON_B = (0, 2, 4, 9, 11, 17)  # 5 or more scores 17
SALMON_C = {3: 10, 4: 12, 5: 15}  # 5 or more scores 15, runs of 1-2 score nothing
HAWK_A = (0, 2, 5, 8, 11, 14, 18, 22, 26)  # by lone hawks, 8 or more scores 26
HAWK_B = (0, 0, 5, 9, 12, 16, 20, 24, 28)  # by lone hawks that see another hawk
HAWK_C_LINE = 3  # per line of sight between two hawks
HAWK_D = (0, 4, 7, 9)  # by animal types between a pair, 3 or more scores 9
FOX_A = (0, 1, 2, 3, 4, 5)  # by animal types around a fox
FOX_B = (0, 3, 5, 7)  # by pairs around a fox
FOX_C = (0, 1, 2, 3, 4, 5, 6)  # by the most numerous animal around a fox
FOX_D = (0, 5, 7, 9, 11)  # by pairs around a fox pair
FAMILY_GROUP = {1: 2, 2: 5, 3: 9}  # 3 or more scores 9

# One lookup for the card faces the browser draws.
CARD_TABLES = {
    "bear": {
        "A": {"title": "Pairs", "rows": [[str(n), BEAR_A[n]] for n in range(1, 5)], "head": ["Pairs", "Points"]},
        "B": {"title": "Trios", "rows": [["each group of 3", BEAR_B_GROUP]], "head": ["Group", "Points"]},
        "C": {
            "title": "Small groups",
            "rows": [[str(k), v] for k, v in BEAR_C.items()] + [["1 + 2 + 3", f"+{BEAR_C_BONUS}"]],
            "head": ["Group size", "Points"],
        },
        "D": {
            "title": "Big groups",
            "rows": [[str(k), v] for k, v in BEAR_D.items()],
            "head": ["Group size", "Points"],
        },
    },
    "elk": {
        "A": {"title": "Lines", "rows": [[str(k), v] for k, v in ELK_A.items()], "head": ["Line", "Points"]},
        "B": {
            "title": "Shapes",
            "rows": [["single", 2], ["pair", 5], ["triangle", 9], ["rhombus", 13]],
            "head": ["Shape", "Points"],
        },
        "C": {
            "title": "Herds",
            "rows": [[str(n) if n < 8 else "8+", ELK_C[n]] for n in range(1, 9)],
            "head": ["Herd", "Points"],
        },
        "D": {
            "title": "Circles",
            "rows": [[str(n), ELK_D[n]] for n in range(1, 7)],
            "head": ["Around a ring", "Points"],
        },
    },
    "salmon": {
        "A": {
            "title": "Long runs",
            "rows": [[str(n) if n < 7 else "7+", SALMON_A[n]] for n in range(1, 8)],
            "head": ["Run", "Points"],
        },
        "B": {
            "title": "Short runs",
            "rows": [[str(n) if n < 5 else "5+", SALMON_B[n]] for n in range(1, 6)],
            "head": ["Run", "Points"],
        },
        "C": {"title": "Runs of 3-5", "rows": [["3", 10], ["4", 12], ["5+", 15]], "head": ["Run", "Points"]},
        "D": {
            "title": "Runs and company",
            "rows": [["each salmon", 1], ["each adjacent animal", 1]],
            "head": ["", "Points"],
        },
    },
    "hawk": {
        "A": {
            "title": "Lone hawks",
            "rows": [[str(n) if n < 8 else "8+", HAWK_A[n]] for n in range(1, 9)],
            "head": ["Lone hawks", "Points"],
        },
        "B": {
            "title": "Hawks in sight",
            "rows": [[str(n) if n < 8 else "8", HAWK_B[n]] for n in range(2, 9)],
            "head": ["Hawks", "Points"],
        },
        "C": {"title": "Lines of sight", "rows": [["each line", HAWK_C_LINE]], "head": ["", "Points"]},
        "D": {
            "title": "Pairs",
            "rows": [["1", 4], ["2", 7], ["3+", 9]],
            "head": ["Animal types between", "Points"],
        },
    },
    "fox": {
        "A": {
            "title": "Variety",
            "rows": [[str(n), FOX_A[n]] for n in range(1, 6)],
            "head": ["Types around a fox", "Points"],
        },
        "B": {
            "title": "Pairs",
            "rows": [[str(n), FOX_B[n]] for n in range(1, 4)],
            "head": ["Pairs around a fox", "Points"],
        },
        "C": {
            "title": "Crowd",
            "rows": [[str(n), FOX_C[n]] for n in range(1, 7)],
            "head": ["Most of one kind", "Points"],
        },
        "D": {
            "title": "Fox pairs",
            "rows": [[str(n), FOX_D[n]] for n in range(1, 5)],
            "head": ["Pairs around two foxes", "Points"],
        },
    },
}
FAMILY_TABLE = {
    "title": "Family",
    "rows": [["1", 2], ["2", 5], ["3+", 9]],
    "head": ["Group size", "Points"],
}


# --------------------------------------------------------------------------------------------- hex helpers
def components(cells: Iterable[Hex]) -> list[set[Hex]]:
    """Groups of cells that touch, in a stable order."""
    left = set(cells)
    groups = []
    while left:
        start = min(left)
        group = {start}
        stack = [start]
        left.remove(start)
        while stack:
            for n in neighbors(stack.pop()):
                if n in left:
                    left.remove(n)
                    group.add(n)
                    stack.append(n)
        groups.append(group)
    return groups


def _pick(table: tuple[int, ...], n: int) -> int:
    return table[min(n, len(table) - 1)]


def best_packing(cells: Iterable[Hex], formations: dict[frozenset[Hex], int]) -> int:
    """The most points from choosing disjoint formations among `cells` (a cell may stay unused).

    Formations are connected, so each group of touching cells is solved on its own."""
    by_min: dict[Hex, list[tuple[frozenset[Hex], int]]] = defaultdict(list)
    for shape, points in formations.items():
        by_min[min(shape)].append((shape, points))

    def solve(left: frozenset[Hex], memo: dict[frozenset[Hex], int]) -> int:
        if not left:
            return 0
        hit = memo.get(left)
        if hit is not None:
            return hit
        first = min(left)
        best = solve(left - {first}, memo)
        for shape, points in by_min.get(first, ()):
            if shape <= left:
                best = max(best, points + solve(left - shape, memo))
        memo[left] = best
        return best

    return sum(solve(frozenset(group), {}) for group in components(cells))


# --------------------------------------------------------------------------------------------- bears
def score_bear(card: str, bears: set[Hex]) -> int:
    sizes = [len(g) for g in components(bears)]
    if card == "A":
        return _pick(BEAR_A, sizes.count(2))
    if card == "B":
        return BEAR_B_GROUP * sizes.count(3)
    if card == "C":
        points = sum(BEAR_C.get(n, 0) for n in sizes)
        return points + (BEAR_C_BONUS if {1, 2, 3} <= set(sizes) else 0)
    return sum(BEAR_D.get(n, 0) for n in sizes)  # D


# --------------------------------------------------------------------------------------------- elk
_FORWARD = ((1, 0), (0, 1), (1, -1))  # one direction of each of the three axes, so a line is found once


def _lines(elk: set[Hex]) -> dict[frozenset[Hex], int]:
    found: dict[frozenset[Hex], int] = {}
    for start in elk:
        for dq, dr in _FORWARD:
            cells = [start]
            while len(cells) <= 4:
                found[frozenset(cells)] = ELK_A[len(cells)]
                nxt = (cells[-1][0] + dq, cells[-1][1] + dr)
                if nxt not in elk or len(cells) == 4:
                    break
                cells.append(nxt)
    return found


def _shapes(elk: set[Hex]) -> dict[frozenset[Hex], int]:
    found: dict[frozenset[Hex], int] = {frozenset([h]): ELK_B[1] for h in elk}
    for a in elk:
        na = set(neighbors(a))
        for b in na & elk:
            if a < b:
                found[frozenset([a, b])] = ELK_B[2]
                common = [c for c in neighbors(b) if c in na]  # the two hexes touching both
                for c in common:
                    if c in elk:
                        found[frozenset([a, b, c])] = ELK_B[3]
                if len(common) == 2 and common[0] in elk and common[1] in elk:
                    found[frozenset([a, b, *common])] = ELK_B[4]
    return found


def _rings(elk: set[Hex]) -> dict[frozenset[Hex], int]:
    """Elk standing next to each other around one hex (any hex, empty or not): arcs of 1 to 6 of its six neighbours."""
    found: dict[frozenset[Hex], int] = {}
    centres = {n for h in elk for n in neighbors(h)}
    for c in centres:
        ring = neighbors(c)  # consecutive entries touch, and so do the last and the first
        for start in range(6):
            for length in range(1, 7):
                cells = [ring[(start + i) % 6] for i in range(length)]
                if all(x in elk for x in cells):
                    found[frozenset(cells)] = ELK_D[length]
                else:
                    break
    return found


def score_elk(card: str, elk: set[Hex]) -> int:
    if not elk:
        return 0
    if card == "A":
        return best_packing(elk, _lines(elk))
    if card == "B":
        return best_packing(elk, _shapes(elk))
    if card == "C":
        return sum(_pick(ELK_C, len(g)) for g in components(elk))
    return best_packing(elk, _rings(elk))  # D


# --------------------------------------------------------------------------------------------- salmon
def salmon_runs(salmon: set[Hex]) -> list[set[Hex]]:
    """A run is a group of touching salmon in which no salmon touches more than two others."""
    return [g for g in components(salmon) if all(sum(n in g for n in neighbors(h)) <= 2 for h in g)]


def score_salmon(card: str, salmon: set[Hex], tokens: dict[Hex, str]) -> int:
    runs = salmon_runs(salmon)
    if card == "A":
        return sum(_pick(SALMON_A, len(r)) for r in runs)
    if card == "B":
        return sum(_pick(SALMON_B, len(r)) for r in runs)
    if card == "C":
        return sum(SALMON_C[min(len(r), 5)] for r in runs if len(r) >= 3)
    total = 0  # D: a point for each salmon and for each animal next to the run (each animal counted once)
    for run in runs:
        around = {n for h in run for n in neighbors(h) if n in tokens and n not in run}
        total += len(run) + len(around)
    return total


# --------------------------------------------------------------------------------------------- hawks
def _sightlines(hawks: set[Hex]) -> list[tuple[Hex, Hex, list[Hex]]]:
    """Every pair of hawks that see each other along a straight line (flat side to flat side), with the hexes
    between them. Another hawk blocks the view. Empty places and other animals do not (reading)."""
    if not hawks:
        return []
    qs = [h[0] for h in hawks]
    rs = [h[1] for h in hawks]
    ss = [h[0] + h[1] for h in hawks]
    box = (min(qs), max(qs), min(rs), max(rs), min(ss), max(ss))
    pairs = []
    for h in sorted(hawks):
        for dq, dr in _FORWARD:
            between = []
            q, r = h[0] + dq, h[1] + dr
            while box[0] <= q <= box[1] and box[2] <= r <= box[3] and box[4] <= q + r <= box[5]:
                if (q, r) in hawks:
                    pairs.append((h, (q, r), between))
                    break
                between.append((q, r))
                q, r = q + dq, r + dr
    return pairs


def _lone(hawks: set[Hex]) -> set[Hex]:
    return {h for h in hawks if not any(n in hawks for n in neighbors(h))}


def score_hawk(card: str, hawks: set[Hex], tokens: dict[Hex, str]) -> int:
    if not hawks:
        return 0
    if card == "A":
        return _pick(HAWK_A, len(_lone(hawks)))
    pairs = _sightlines(hawks)
    if card == "B":
        seeing = {h for a, b, _ in pairs for h in (a, b)}
        return _pick(HAWK_B, len(_lone(hawks) & seeing))
    if card == "C":
        return HAWK_C_LINE * len(pairs)
    # D: each hawk is in at most one pair; a pair scores by the kinds of animal on the line between them
    weight: dict[tuple[Hex, Hex], int] = {}
    for a, b, between in pairs:
        kinds = len({tokens[c] for c in between if c in tokens})
        if kinds:
            weight[(a, b)] = _pick(HAWK_D, kinds)
    return _best_matching(hawks, weight)


def _best_matching(nodes: set[Hex], weight: dict[tuple[Hex, Hex], int]) -> int:
    """Most points from pairing up nodes along weighted edges, each node in at most one pair."""
    partners: dict[Hex, list[tuple[Hex, int]]] = defaultdict(list)
    for (a, b), w in weight.items():
        partners[a].append((b, w))
        partners[b].append((a, w))
    memo: dict[frozenset[Hex], int] = {}

    def solve(left: frozenset[Hex]) -> int:
        if not left:
            return 0
        hit = memo.get(left)
        if hit is not None:
            return hit
        first = min(left)
        rest = left - {first}
        best = solve(rest)
        for other, w in partners.get(first, ()):
            if other in rest:
                best = max(best, w + solve(rest - {other}))
        memo[left] = best
        return best

    total = 0
    seen: set[Hex] = set()  # solve each group of the weight graph on its own (sight pairs need not touch)
    for node in sorted(partners):
        if node in seen:
            continue
        group = {node}
        stack = [node]
        while stack:
            for other, _ in partners[stack.pop()]:
                if other not in group:
                    group.add(other)
                    stack.append(other)
        seen |= group
        total += solve(frozenset(group))
    return total


# --------------------------------------------------------------------------------------------- foxes
def _count_kinds(cells: Iterable[Hex], tokens: dict[Hex, str], skip: str | None = None) -> dict[str, int]:
    counts: dict[str, int] = defaultdict(int)
    for c in cells:
        a = tokens.get(c)
        if a is not None and a != skip:
            counts[a] += 1
    return counts


def score_fox(card: str, foxes: set[Hex], tokens: dict[Hex, str]) -> int:
    if not foxes:
        return 0
    if card == "A":
        return sum(len(set(_count_kinds(neighbors(f), tokens))) for f in foxes)
    if card == "B":
        return sum(
            _pick(FOX_B, sum(1 for n in _count_kinds(neighbors(f), tokens, "fox").values() if n >= 2)) for f in foxes
        )
    if card == "C":
        return sum(max(_count_kinds(neighbors(f), tokens, "fox").values(), default=0) for f in foxes)
    # D: pairs of touching foxes, each fox in at most one pair; score the hexes around the pair
    weight: dict[tuple[Hex, Hex], int] = {}
    for a in foxes:
        for b in neighbors(a):
            if b in foxes and a < b:
                around = {n for h in (a, b) for n in neighbors(h)} - {a, b}
                pairs = sum(1 for n in _count_kinds(around, tokens, "fox").values() if n >= 2)
                if pairs:
                    weight[(a, b)] = _pick(FOX_D, pairs)
    return _best_matching(foxes, weight)


# --------------------------------------------------------------------------------------------- family card
def score_family(animal_cells: set[Hex]) -> int:
    return sum(FAMILY_GROUP[min(len(g), 3)] for g in components(animal_cells))


# --------------------------------------------------------------------------------------------- all wildlife
def score_animal(animal: str, card: str, tokens: dict[Hex, str]) -> int:
    cells = {h for h, a in tokens.items() if a == animal}
    if not cells:
        return 0
    if card == FAMILY:
        return score_family(cells)
    if animal == "bear":
        return score_bear(card, cells)
    if animal == "elk":
        return score_elk(card, cells)
    if animal == "salmon":
        return score_salmon(card, cells, tokens)
    if animal == "hawk":
        return score_hawk(card, cells, tokens)
    return score_fox(card, cells, tokens)


def wildlife_scores(cards: dict[str, str], tokens: dict[Hex, str]) -> dict[str, int]:
    return {animal: score_animal(animal, card, tokens) for animal, card in cards.items()}


# --------------------------------------------------------------------------------------------- habitats
def corridor_sizes(edges: dict[Hex, tuple[str, ...]]) -> dict[str, int]:
    """For each terrain, the number of tiles in the biggest corridor: tiles joined along edges of that terrain."""
    sizes = dict.fromkeys(TERRAINS, 0)
    for terrain in TERRAINS:
        left = {h for h, e in edges.items() if terrain in e}
        best = 0
        while left:
            start = left.pop()
            seen = {start}
            stack = [start]
            while stack:
                h = stack.pop()
                for d, (dq, dr) in enumerate(DIRS):
                    n = (h[0] + dq, h[1] + dr)
                    if n in left and edges[h][d] == terrain and edges[n][(d + 3) % 6] == terrain:
                        left.remove(n)
                        seen.add(n)
                        stack.append(n)
            best = max(best, len(seen))
        sizes[terrain] = best
    return sizes


def majority_bonus(sizes: list[int], players: int) -> list[int]:
    """Corridor majority points for one terrain, given every player's biggest corridor of it."""
    if players == 1:
        return [2 if sizes[0] >= 7 else 0]
    best = max(sizes)
    if best == 0:
        return [0] * len(sizes)
    top = [i for i, s in enumerate(sizes) if s == best]
    bonus = [0] * len(sizes)
    if players == 2:
        for i in top:
            bonus[i] = 1 if len(top) > 1 else 2
        return bonus
    if len(top) == 1:
        bonus[top[0]] = 3
        rest = sorted({s for s in sizes if s < best}, reverse=True)
        if rest and rest[0] > 0:
            second = [i for i, s in enumerate(sizes) if s == rest[0]]
            if len(second) == 1:
                bonus[second[0]] = 1
    else:
        for i in top:
            bonus[i] = 2 if len(top) == 2 else 1
    return bonus


# --------------------------------------------------------------------------------------------- solo rating
SOLO_RATINGS = (
    (110, "Ascended!!"),
    (100, "Elite!"),
    (90, "Excellent!"),
    (80, "Very Good!"),
    (70, "You're getting it!"),
    (60, "A good start!"),
)


def solo_rating(total: int) -> str | None:
    return next((text for floor, text in SOLO_RATINGS if total >= floor), None)
