"""The effect language of the cards: a card's effect is a list of ops, each a plain tuple the engine interprets.

Constructors here keep the card tables readable (`lead("r"), battle(2, 2, swok=[gfcard()])`). An op is
`(name, *args)`; sequences are lists/tuples of ops. Colours are "r" (red, combat), "b" (blue, magic) and "p" (purple,
diplomacy); a lead slot like "rb" means "one lead, red or blue". Rows are the action rows of a hero sheet."""

from __future__ import annotations

from typing import Any

Op = tuple[Any, ...]


# ---- resources
def lead(*slots: str) -> Op:
    return ("lead", tuple(slots))


def anyl(n: int = 1) -> Op:
    return ("lead", ("rbp",) * n)


def gold(n: int) -> Op:
    return ("gold", n)


def vp(n: int) -> Op:
    return ("vp", n)


def losevp(n: int) -> Op:
    return ("losevp", n)


def spend(**cost: int) -> Op:
    """Pay: r/b/p leads, any = leads of any colours, g = gold. Pays what you have if you have too little."""
    return ("spend", dict(cost))


# ---- health and foul fate
def hurt(w: int = 0, s: int = 0, per: bool = False) -> Op:
    """Suffer w minor and s severe wounds (per: for each point short in the battle)."""
    return ("hurt", w, s, per)


def flip(n: int | str = "all") -> Op:
    return ("flip", n)


def heal(w: int | str = 0, s: int | str = 0) -> Op:
    return ("heal", w, s)


def fate(n: int = 1, per: bool = False) -> Op:
    """Suffer foul fate: tokens on open foul fate spaces of your sheet."""
    return ("fate", n, per)


def fate_row(row: str, n: int = 1) -> Op:
    """Place a foul fate token on that action's space of your sheet, if able."""
    return ("fate_row", row, n)


def fate_each(who: str, n: int = 1) -> Op:
    """who: others | all | region (every hero, in turn order, suffers n foul fate)."""
    return ("fate_each", who, n)


def unfate(n: int | str = 1, where: str = "sheet") -> Op:
    """Remove foul fate from your sheet or your region (where: sheet | region | any_region | each_region)."""
    return ("unfate", n, where)


def rfate(where: str = "mine", n: int = 1, able: bool = False) -> Op:
    """Place foul fate tokens in a region (mine | adj | any | each | each_free); able: "if able", only a free space."""
    return ("rfate", where, n, able)


# ---- draws and the war
def ffcard(n: int = 1) -> Op:
    return ("ffcard", n)


def gfcard(n: int = 1) -> Op:
    return ("gfcard", n)


def devcard(n: int = 1, keep: int = 1) -> Op:
    return ("devcard", n, keep)


def inv(col: str | None = None, n: int = 1, pick: int = 0) -> Op:
    """Draw n investigation cards (col None: any deck of your choice) and resolve them (pick: choose that many)."""
    return ("inv", col, n, pick)


def reveal(col: str | None, n: int, setbacks: str = "none") -> Op:
    """Reveal n cards, choose 1 to resolve, discard the rest (setbacks: none | all | one -> also resolve them)."""
    return ("reveal", col, n, setbacks)


def war(n: int = 1) -> Op:
    return ("war", n)


def delay() -> Op:
    return ("delay",)


# ---- monsters, charges, movement
def place(tier: str, where: str = "mine", n: int = 1, up: bool = False) -> Op:
    """Place monster tokens (tier: bronze | silver | gold | any) in a region (mine | adj | any | each | each_free
    | other: each in a different region)."""
    return ("place", tier, where, n, up)


def charge(n: int = 1, cards: int = 1) -> Op:
    """Place n markers on each of up to `cards` of your development cards (cards 99: all of them)."""
    return ("charge", n, cards)


def goto(loc: str) -> Op:
    return ("goto", loc)


def travel(routes: tuple[int, ...] = (1, 2)) -> Op:
    return ("travel", routes)


def act(row: str) -> Op:
    return ("act", row)


# ---- flow
def battle(att: int = 0, de: int = 0, sp: int = 0, **clauses: Any) -> Op:
    """Fight an enemy with those stats. Clauses: before, swok, swbad, shok, shbad, spok, spbad (lists of ops)."""
    return ("battle", {"att": att, "def": de, "sp": sp}, clauses)


def roll(
    times: int | str = 1,
    ok: list[Op] | None = None,
    bad: list[Op] | None = None,
    none: list[Op] | None = None,
    atleast: list[Op] | None = None,
) -> Op:
    """Roll your hero dice `times` times: each success runs `ok`, each failure `bad`; with no success at all `none`."""
    return ("roll", times, ok or [], bad or [], none or [], atleast or [])


def choose(*options: list[Op]) -> Op:
    """Pick one option (an option that begins with a payment you cannot make is not offered)."""
    return ("choose", tuple(tuple(o) for o in options))


def may(*ops: Op) -> Op:
    return ("choose", (tuple(ops), ()))


def times(counter: str, *ops: Op) -> Op:
    """Run the ops once for each of whatever `counter` counts (see Game.count)."""
    return ("times", counter, tuple(ops))


def ifhero(hero: str, *ops: Op) -> Op:
    return ("ifhero", hero, tuple(ops))


def iff(flag: str, *ops: Op) -> Op:
    """Run the ops when the context flag is set (e.g. 'fail_sw': a sword failed in the battle just fought)."""
    return ("iff", flag, tuple(ops))


def each_hero(*ops: Op, region: bool = False) -> Op:
    """Every hero (or: every hero in your region), in turn order starting with you, resolves the ops."""
    return ("each_hero", tuple(ops), region)


def others(*ops: Op) -> Op:
    return ("others", tuple(ops))


def custom(name: str, *args: Any) -> Op:
    return ("custom", name, args)


# ---- cards that stay
def task(kind: str, arg: Any, *reward: Op) -> Op:
    """Keep the card until the task is done: kind go (arg: place) | act (arg: row, or 'travel2') | defeat (arg:
    tier or 'any') | discard_vi | rest_pay. The reward runs once."""
    return ("task", kind, arg, tuple(reward))


def keep_trait() -> Op:
    return ("keep_trait",)


def discard_inv(n: int = 1) -> Op:
    return ("discard_inv", n)


def discard_dev(n: int = 1, first: str | None = None) -> Op:
    return ("discard_dev", n, first)


def discard_gf(n: int = 1) -> Op:
    return ("discard_gf", n)


def hold(kind: str, *ops: Op) -> Op:
    """Keep this card in play: its standing effect is defined in cards.HELD[kind] (ops: what it runs when it fires)."""
    return ("hold", kind, tuple(ops))


# ---- more constructors
def wound_row(row: str, severe: bool = False) -> Op:
    """Place a wound token on that action's space of your sheet, if able."""
    return ("wound_row", row, severe)


def goldfor(n: int, mode: str, *ops: Op) -> Op:
    """Spend up to n gold; for each gold spent run the ops (mode 'each') or roll the hero dice and run them on a
    success (mode 'roll')."""
    return ("goldfor", n, mode, tuple(ops))


def ifn(counter: str, n: int, *ops: Op) -> Op:
    """Run the ops when the counter is at least n."""
    return ("ifn", counter, n, tuple(ops))


def dvi(n: int = 1) -> Op:
    """Discard n valuable information cards (cannot be chosen without that many)."""
    return ("dvi", n)


def proof(col: str, n: int = 1) -> Op:
    return ("proof", col, n)


def ab(
    when: str,
    ops: list[Op] | None = None,
    cost: dict[str, int] | None = None,
    give: Any = None,
    once: str | None = None,
    mod: str | None = None,
    plus: tuple[dict[str, int], list[Op], bool] | None = None,
) -> dict[str, Any]:
    """An ability of a good fortune or development card. when: turn (operations) | battle | start (of battle) | travel
    | investigate | invdraw | encounter | rest | quests | delay | action | complete | spell (a marker was spent from a
    Spell) | passive. cost: ch (marker on the card), sp/sign/dg (a battle result), g, ff/w (suffer). give: battle
    results produced (a dict, or a list of alternatives). plus: (extra cost, ops, replaces the main effect)."""
    return {"when": when, "ops": ops or [], "cost": cost or {}, "give": give, "once": once, "mod": mod, "plus": plus}
