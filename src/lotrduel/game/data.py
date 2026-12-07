"""Everything printed on the components: the 69 Chapter cards, the 7 Landmark tiles, the 18 Alliance tokens, the map
and the Quest of the Ring track. Transcribed from the rulebook, the card list and the Player Aid; nothing is invented.

Seats: 0 is the Fellowship of the Ring, 1 is Sauron (Sauron begins the game).
"""

from __future__ import annotations

from dataclasses import dataclass

FELLOWSHIP, SAURON = 0, 1
SIDES = ("Fellowship of the Ring", "Sauron")
SIDE_SHORT = ("Fellowship", "Sauron")

# ------------------------------------------------------------------------------------------------- skills, races
RUSE, STRENGTH, COURAGE, KNOWLEDGE, LEADERSHIP = "ruse", "strength", "courage", "knowledge", "leadership"
SKILLS = (RUSE, STRENGTH, COURAGE, KNOWLEDGE, LEADERSHIP)
ELVES, ENTS, HOBBITS, HUMANS, DWARVES, WIZARDS = "elves", "ents", "hobbits", "humans", "dwarves", "wizards"
RACES = (ELVES, ENTS, HOBBITS, HUMANS, DWARVES, WIZARDS)
EAGLE = "eagle"  # the extra Race symbol on one Alliance token

# ------------------------------------------------------------------------------------------------- the map
REGIONS = ("lindon", "arnor", "rhovanion", "enedwaith", "rohan", "gondor", "mordor")
REGION_NAMES = {
    "lindon": "Lindon",
    "arnor": "Arnor",
    "rhovanion": "Rhovanion",
    "enedwaith": "Enedwaith",
    "rohan": "Rohan",
    "gondor": "Gondor",
    "mordor": "Mordor",
}
EDGES = (
    ("lindon", "arnor"),
    ("arnor", "rhovanion"),
    ("arnor", "enedwaith"),
    ("rhovanion", "enedwaith"),
    ("rhovanion", "rohan"),
    ("enedwaith", "rohan"),
    ("enedwaith", "gondor"),
    ("rohan", "gondor"),
    ("rohan", "mordor"),
    ("gondor", "mordor"),
)
NEIGHBOURS: dict[str, tuple[str, ...]] = {
    r: tuple(sorted({b if a == r else a for a, b in EDGES if r in (a, b)}, key=REGIONS.index)) for r in REGIONS
}
START_UNITS = (("arnor", FELLOWSHIP), ("mordor", SAURON))  # two Units each
UNITS_EACH, FORTRESSES_EACH = 15, 7
START_COINS = (3, 2)

# ------------------------------------------------------------------------------------------------- the Quest track
# Frodo and Sam walk 14 spaces from their start to Mount Doom (positions 14..28). The Nazgûl's piece is a glass slider
# laid on top of Frodo's: it carries its own 15 spaces, starts 14 behind Frodo and slides forward whenever Frodo moves,
# so the gap only ever shrinks. Each strip has the same four Bonus spaces, 3, 6, 9 and 12 spaces from its start
# (rulebook, p. 6): a Coin, a Unit, another turn, an enemy Fortress removed. The Nazgûl's Bonus spaces ride on the
# slider, so he reaches them with his own steps only; Frodo reaches his with his.
TRACK_LENGTH = 28
NAZGUL_START, FRODO_START = 0, 14
BONUS_KINDS = ("coin", "unit", "turn", "fortress")
BONUS_STEPS: dict[int, str] = {3 * (i + 1): kind for i, kind in enumerate(BONUS_KINDS)}  # steps from one's own start

# ------------------------------------------------------------------------------------------------- cards
GREY, GREEN, RED, PURPLE, YELLOW, BLUE = "grey", "green", "red", "purple", "yellow", "blue"
COLORS = (GREY, GREEN, RED, PURPLE, YELLOW, BLUE)


@dataclass(frozen=True)
class Card:
    id: str
    chapter: int
    name: str
    color: str
    coins: int = 0  # Coin cost
    skills: tuple[str, ...] = ()  # Skill cost (a missing Skill symbol costs 1 Coin)
    chain_in: str | None = None  # the chaining symbol that lets you play it for free
    chain_out: str | None = None  # the chaining symbol in its top-right corner
    gives: tuple[tuple[str, ...], ...] = ()  # grey: one entry per symbol; several names = "/" (use one per turn)
    race: str | None = None  # green
    units: int = 0  # red
    regions: tuple[str, ...] = ()  # red: the two banners
    rings: int = 0  # blue
    coin_gain: int = 0  # yellow
    effects: tuple[str, ...] = ()  # purple, in printed order: "move", "coin" (opponent loses 1), "remove"

    def to_json(self) -> dict:
        out: dict = {"id": self.id, "chapter": self.chapter, "name": self.name, "color": self.color}
        for key in ("coins", "skills", "chain_in", "chain_out", "race", "units", "regions", "rings", "coin_gain"):
            value = getattr(self, key)
            if value:
                out[key] = list(value) if isinstance(value, tuple) else value
        if self.gives:
            out["gives"] = [list(g) for g in self.gives]
        if self.effects:
            out["effects"] = list(self.effects)
        return out


R, S, C, K, L = RUSE, STRENGTH, COURAGE, KNOWLEDGE, LEADERSHIP
_cards: list[Card] = []


def _add(**kw) -> None:
    _cards.append(Card(**kw))


def _grey(ch, cid, name, gives, coins=0, skills=()):
    _add(id=cid, chapter=ch, name=name, color=GREY, gives=tuple(tuple(g) for g in gives), coins=coins, skills=skills)


def _red(ch, cid, name, units, a, b, skills=(), cin=None, cout=None):
    _add(
        id=cid,
        chapter=ch,
        name=name,
        color=RED,
        units=units,
        regions=(a, b),
        skills=skills,
        chain_in=cin,
        chain_out=cout,
    )


def _green(ch, cid, name, race, skills=(), cin=None, cout=None):
    _add(id=cid, chapter=ch, name=name, color=GREEN, race=race, skills=skills, chain_in=cin, chain_out=cout)


def _blue(ch, cid, name, rings, coins=0, skills=(), cin=None, cout=None):
    _add(
        id=cid, chapter=ch, name=name, color=BLUE, rings=rings, coins=coins, skills=skills, chain_in=cin, chain_out=cout
    )


def _yellow(ch, cid, name, gain, skills=(), cin=None, cout=None):
    _add(id=cid, chapter=ch, name=name, color=YELLOW, coin_gain=gain, skills=skills, chain_in=cin, chain_out=cout)


def _purple(ch, cid, name, effects, skills):
    _add(id=cid, chapter=ch, name=name, color=PURPLE, effects=tuple(effects), skills=skills)


# ---- chapter 1 (23 cards, 20 are dealt)
_red(1, "orcs", "Orcs", 1, "gondor", "rohan", (R,), cout="bow")
_red(1, "fellowship", "Fellowship", 1, "enedwaith", "rhovanion", cout="helmet")
_red(1, "balrog", "Balrog", 1, "lindon", "arnor", cout="sword")
_green(1, "gimli", "Gimli", DWARVES, (L,), cout="anvil")
_green(1, "legolas", "Legolas", ELVES, (K,), cout="harp")
_green(1, "aragorn", "Aragorn", HUMANS, (K,), cout="horseshoe")
_green(1, "frodo-sam", "Frodo & Sam", HOBBITS, (L,), cout="cookpot")
_blue(1, "gollum-cave-1", "Gollum - Cave", 1)
_blue(1, "gollum-cave-2", "Gollum - Cave", 1, coins=1, cout="fish")
_blue(1, "gollum-cave-3", "Gollum - Cave", 1, skills=(S,), cout="unicorn")
_blue(1, "gollum-cave-4", "Gollum - Cave", 1, skills=(C,), cout="mug")
_grey(1, "dead-marshes-1", "Dead Marshes", [[C]])
_grey(1, "dead-marshes-2", "Dead Marshes", [[C]])
_grey(1, "dwarf-smith-1", "Dwarf Smith", [[S]])
_grey(1, "dwarf-smith-2", "Dwarf Smith", [[S]])
_grey(1, "archives-1", "Archives - Minas Tirith", [[K]])
_grey(1, "imrahil-1", "Imrahil - Captain of the West", [[L]])
_grey(1, "nazgul-1", "Nazgûl", [[R]])
_grey(1, "nazgul-2", "Nazgûl", [[R]])
for _i in range(1, 5):
    _yellow(1, f"gold-coins-{_i}", "Gold Coins", 2)

# ---- chapter 2
_red(2, "uruk-hai", "Uruk-Hai", 2, "gondor", "mordor", (R, R, R), cin="bow")
_red(2, "spearmen", "Spearmen", 2, "lindon", "enedwaith", (S, S, C), cin="helmet", cout="armor")
_red(2, "archers", "Archers", 2, "mordor", "rohan", (R, R, K), cin="sword", cout="axe")
_red(2, "first-light", "First Light of the Fifth Day", 2, "arnor", "rhovanion", (C, C, L))
_red(2, "attack-troll", "Attack Troll", 2, "lindon", "rohan", (R, S, C))
_green(2, "dwarves", "Dwarves", DWARVES, (S, S, L), cin="anvil")
_green(2, "galadriel", "Galadriel", ELVES, (C, L, K), cin="harp")
_green(2, "eowyn", "Éowyn", HUMANS, (C, C, K), cin="horseshoe", cout="scroll")
_green(2, "merry-pippin", "Merry & Pippin", HOBBITS, (R, R, L), cin="cookpot", cout="acorn")
_blue(2, "gollum-river-1", "Gollum - River", 1, skills=(C, S), cin="unicorn")
_blue(2, "gollum-river-2", "Gollum - River", 1, coins=1, cin="mug")
_blue(2, "gollum-river-3", "Gollum - River", 2, skills=(S, C, C), cout="campfire")
_blue(2, "gollum-river-4", "Gollum - River", 2, skills=(S, S, K), cout="bedroll")
_blue(2, "gollum-river-5", "Gollum - River", 1, skills=(R, S))
_grey(2, "archives-2", "Archives - Minas Tirith", [[K]])
_grey(2, "imrahil-2", "Imrahil - Captain of the West", [[L]])
_grey(2, "spiders", "Spiders of Mirkwood", [[C], [C]], coins=1)
_grey(2, "oliphaunt", "Oliphaunt", [[S], [S]], coins=1)
_grey(2, "lothlorien-cloak", "Lothlórien Cloak", [[R], [R]], coins=1)
_grey(2, "captains-of-the-west", "Captains of the West", [[L, K]], coins=1, skills=(R,))
_grey(2, "ambush", "Ambush", [[R, S, C]], coins=1, skills=(L, K))
_yellow(2, "bags-of-gold", "Bags of Gold", 3, cout="chest")
_yellow(2, "treasure-chests-1", "Treasure Chests", 4)

# ---- chapter 3
_red(3, "minas-tirith", "Minas Tirith", 3, "enedwaith", "rohan", (S, S, C, C), cin="armor")
_red(3, "banners", "Banners", 3, "gondor", "arnor", (R, S, L, L, K), cin="axe")
_red(3, "oliphaunts", "Oliphaunts", 3, "enedwaith", "arnor", (R, R, C, C))
_red(3, "nazgul-bird", "Nazgûl-Bird", 3, "rhovanion", "gondor", (R, R, R, L, L))
_red(3, "mountain-trolls", "Mountain Trolls", 3, "lindon", "mordor", (R, R, C, K, K))
_red(3, "imrahils-cavalry", "Imrahil's Cavalry", 3, "rhovanion", "mordor", (R, S, S, C, C))
_green(3, "saruman", "Saruman", WIZARDS, (S, S, L, K))
_green(3, "gandalf", "Gandalf", WIZARDS, (R, R, L, L), cin="scroll")
_green(3, "treebeard", "Treebeard", ENTS, (S, S, K, K), cin="acorn")
_green(3, "quickbeam", "Quickbeam", ENTS, (C, C, L, K))
_blue(3, "gollum-close-1", "Gollum - Close", 2, skills=(R, R, C, C), cin="fish")
_blue(3, "gollum-close-2", "Gollum - Close", 2, skills=(R, S, S, S), cin="campfire")
_blue(3, "gollum-close-3", "Gollum - Close", 2, skills=(R, R, R, C), cin="bedroll")
_blue(3, "gollum-close-4", "Gollum - Close", 2, skills=(S, S, L))
_blue(3, "gollum-close-5", "Gollum - Close", 3, coins=3)
_purple(3, "battering-ram", "Battering Ram", ["remove", "coin", "move"], (S, S, L))
_purple(3, "orcs-ch3", "Orcs", ["coin", "move", "move"], (R, S, C, K))
_purple(3, "ballista", "Ballista", ["remove", "remove", "coin"], (S, C, K, K))
_purple(3, "swords-orc", "Swords Orc", ["remove", "coin", "coin"], (C, C, C, L))
_purple(3, "mountain-army", "Mountain Army", ["remove", "move", "move"], (S, S, S, K))
_purple(3, "hill-army", "Hill Army", ["move", "move", "move"], (C, C, L, K))
_yellow(3, "treasure-chests-2", "Treasure Chests", 5, (R, R, C), cin="chest")
_yellow(3, "treasure-chests-3", "Treasure Chests", 5, (R, L, K))

CARDS: dict[str, Card] = {c.id: c for c in _cards}
CHAPTER_CARDS: dict[int, tuple[str, ...]] = {ch: tuple(c.id for c in _cards if c.chapter == ch) for ch in (1, 2, 3)}

# The chapter layouts (rulebook p. 3): rows from top to bottom, x in half-card widths, True = face up. A card is
# covered by the cards of the next row that sit one step to its left and right, so the last row is available first.
_ROWS = {
    1: [
        ([2, 4], True),
        ([1, 3, 5], False),
        ([0, 2, 4, 6], True),
        ([-1, 1, 3, 5, 7], False),
        ([-2, 0, 2, 4, 6, 8], True),
    ],
    2: [
        ([0, 2, 4, 6, 8, 10], True),
        ([1, 3, 5, 7, 9], False),
        ([2, 4, 6, 8], True),
        ([3, 5, 7], False),
        ([4, 6], True),
    ],
    3: [
        ([2, 4], True),
        ([1, 3, 5], False),
        ([0, 2, 4, 6], True),
        ([1, 5], False),
        ([0, 2, 4, 6], True),
        ([1, 3, 5], False),
        ([2, 4], True),
    ],
}
LAYOUT: dict[int, tuple[tuple[int, int, bool], ...]] = {
    ch: tuple((r, x, up) for r, (xs, up) in enumerate(rows) for x in xs) for ch, rows in _ROWS.items()
}
for _ch in LAYOUT.values():
    assert len(_ch) == 20


def covered_by(chapter: int) -> list[list[int]]:
    """For each slot of a chapter layout, the slots that cover it."""
    layout = LAYOUT[chapter]
    index = {(r, x): i for i, (r, x, _) in enumerate(layout)}
    return [[j for dx in (-1, 1) if (j := index.get((r + 1, x + dx))) is not None] for r, x, _ in layout]


# ------------------------------------------------------------------------------------------------- landmark tiles
@dataclass(frozen=True)
class Tile:
    id: str
    name: str
    region: str  # where the Fortress goes
    skills: tuple[str, ...]  # (the extra Coin cost is the number of your Fortresses already on the board)
    units: int = 0  # Units placed in that region together with the Fortress
    coins: int = 0
    moves: int = 0
    rings: int = 0
    other: str = ""  # "discard" (Barad-Dûr), "alliance" (Grey Havens), "grey" (Isengard)

    def to_json(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "region": self.region,
            "skills": list(self.skills),
            "units": self.units,
            "coins": self.coins,
            "moves": self.moves,
            "rings": self.rings,
            "other": self.other,
        }


TILES: dict[str, Tile] = {
    t.id: t
    for t in (
        Tile("barad-dur", "Barad-Dûr", "mordor", (C, C, C, L, L, K), other="discard"),
        Tile("bree", "Bree", "arnor", (S, S, S, C, C, L), units=2, moves=2),
        Tile("erebor", "Erebor", "rhovanion", (R, S, S, C, L, K), coins=5, moves=1),
        Tile("grey-havens", "Grey Havens", "lindon", (S, S, S, L, L, K), other="alliance"),
        Tile("helms-deep", "Helm's Deep", "rohan", (R, R, R, L, L, K), units=3),
        Tile("isengard", "Isengard", "enedwaith", (R, R, C, C, C, K), other="grey", rings=1),
        Tile("minas-tirith-tile", "Minas Tirith", "gondor", (R, R, R, S, K, K), units=1, rings=2),
    )
}

# ------------------------------------------------------------------------------------------------- alliance tokens
# One entry per token: (effect id, text). The first three Ents/Wizards-style effects are immediate, the rest last.
TOKEN_EFFECTS: dict[str, tuple[tuple[str, str], ...]] = {
    ELVES: (
        ("yellow_turn", "When you play a Yellow card, take another turn after finishing this one."),
        (
            "red_anywhere",
            "When you play a Red card, you may place all of the concerned Units in any 1 of the 7 regions.",
        ),
        ("skill_any", "Once per turn, benefit from any Skill."),
    ),
    DWARVES: (
        ("landmark_free", "When you play a Landmark tile, ignore the additional Coin cost."),
        ("landmark_turn", "When you play a Landmark tile, take another turn after finishing this one."),
        ("green_moves", "When you play a Green card, also complete 2 movements on the central board."),
    ),
    HOBBITS: (
        (
            "eagle",
            "The Eagle symbol is an additional Race symbol that counts as 1 of the 6 required for the Support of the "
            "Races victory.",
        ),
        ("blue_unit", "When you play a Blue card, also place 1 Unit in any region."),
        ("chain_coins", "When you play a card using a chaining symbol, take 3 Coins from the reserve."),
    ),
    HUMANS: (
        (
            "yellow_quest",
            "When you play a Yellow card, also move your character 1 space on the Quest of the Ring track.",
        ),
        ("red_unit", "When you play a Red card, place 1 additional Unit in the chosen region."),
        (
            "discard_double",
            "When you discard a card, take 2 times the Coins associated with the current chapter "
            "(either 2, 4, or 6 Coins) from the reserve.",
        ),
    ),
    ENTS: (
        ("ent_turn", "Take another turn after finishing this one."),
        ("ent_fortress", "Remove 1 enemy Fortress from any region and return it to your opponent."),
        (
            "ent_choice",
            "Choose, 3 times, between: Remove 1 enemy Unit, Your opponent loses 1 Coin, "
            "or Complete 1 movement on the central board.",
        ),
    ),
    WIZARDS: (
        ("wiz_quest", "Move your character 2 spaces on the Quest of the Ring track."),
        ("wiz_place", "Place 2 Units in 1 region of your choice, or 1 Unit in 2 regions of your choice."),
        ("wiz_discard", "Take all the cards in the discard, secretly choose 1, and play it for free."),
    ),
}
IMMEDIATE_TOKENS = {"ent_turn", "ent_fortress", "ent_choice", "wiz_quest", "wiz_place", "wiz_discard"}
TOKENS: tuple[str, ...] = tuple(f"{race}:{eff}" for race in RACES for eff, _ in TOKEN_EFFECTS[race])


def token_race(token: str) -> str:
    return token.split(":", 1)[0]


def token_effect(token: str) -> str:
    return token.split(":", 1)[1]


def catalogue() -> dict:
    """Static data for the client (served once from the config endpoint)."""
    return {
        "cards": [c.to_json() for c in _cards],
        "tiles": [t.to_json() for t in TILES.values()],
        "tokens": {
            race: [{"effect": e, "text": t, "id": f"{race}:{e}"} for e, t in effs]
            for race, effs in TOKEN_EFFECTS.items()
        },
        "regions": list(REGIONS),
        "region_names": REGION_NAMES,
        "edges": [list(e) for e in EDGES],
        "layout": {str(ch): [list(s) for s in lay] for ch, lay in LAYOUT.items()},
        "bonus_steps": {str(k): v for k, v in BONUS_STEPS.items()},
        "track": {"length": TRACK_LENGTH, "nazgul": NAZGUL_START, "frodo": FRODO_START},
        "sides": list(SIDES),
        "units_each": UNITS_EACH,
        "fortresses_each": FORTRESSES_EACH,
    }
