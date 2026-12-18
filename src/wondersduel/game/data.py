"""Every component of 7 Wonders Duel (base game): 73 cards (66 Age cards + 7 Guilds), 12 Wonders, 10 Progress tokens,
4 Military tokens, the three card layouts. Transcribed from the rulebook's card list (pp. 17–20); costs of the Wonders
from the Wonder cards.

Resources are one letter: c clay, w wood, s stone (raw goods), g glass, p papyrus (manufactured goods).
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Any

RESOURCES = "cwsgp"
RESOURCE_NAMES = {"c": "clay", "w": "wood", "s": "stone", "g": "glass", "p": "papyrus"}
RAW = "cws"
MANUFACTURED = "gp"

BROWN, GREY, BLUE, GREEN, YELLOW, RED, PURPLE = "brown", "grey", "blue", "green", "yellow", "red", "purple"
COLORS = (BROWN, GREY, BLUE, GREEN, YELLOW, RED, PURPLE)

SCIENCES = ("globe", "wheel", "sundial", "mortar", "square", "quill", "law")  # "law" only comes from the Law token
CHAINS = (
    "horseshoe", "sword", "tower", "book", "gear", "mask", "moon", "drop", "vase", "barrel", "target", "helmet",
    "harp", "lamp", "pillar", "sun", "portico",
)  # fmt: skip

START_COINS = 7
CAPITAL = 9  # the pawn on +9 / -9: a capital is conquered
MAX_WONDERS = 7  # only seven Wonders are ever built
SCIENCE_WIN = 6  # different symbols
ZONE_TOKENS = {3: 2, 6: 5}  # pawn distance from the middle that enters a zone with a looting token -> its coins
ZONE_POINTS = ((6, 10), (3, 5), (1, 2))  # pawn distance >= first -> points: spaces 1-2, 3-5 and 6-8 of the track


@dataclass(frozen=True)
class Card:
    id: str
    name: str
    age: int
    color: str
    coins: int = 0  # coin cost
    cost: str = ""  # resource cost, one letter per unit
    needs: str = ""  # chaining symbol that makes it free
    gives: str = ""  # chaining symbol it provides
    prod: str = ""  # fixed production (brown, grey)
    choice: str = ""  # produces one of these each turn (yellow cards, Wonders): not counted for trade prices
    trade: str = ""  # resources it makes cost 1 coin
    shields: int = 0
    vp: int = 0
    science: str = ""
    gain: int = 0  # coins when built
    per: str = ""  # coins per card of a colour in your city ("wonder": per Wonder) ...
    per_n: int = 0  # ... this many each
    guild: str = ""  # guild key

    def public(self) -> dict[str, Any]:
        return {k: v for k, v in self.__dict__.items() if v not in ("", 0)} | {"id": self.id, "name": self.name}


def _c(age: int, color: str, name: str, **kw: Any) -> Card:
    return Card(id=name.lower().replace(" ", "_").replace("-", "_"), name=name, age=age, color=color, **kw)


_LIST: list[Card] = [
    # ---- Age I (23)
    _c(1, BROWN, "Lumber Yard", prod="w"),
    _c(1, BROWN, "Logging Camp", coins=1, prod="w"),
    _c(1, BROWN, "Clay Pool", prod="c"),
    _c(1, BROWN, "Clay Pit", coins=1, prod="c"),
    _c(1, BROWN, "Quarry", prod="s"),
    _c(1, BROWN, "Stone Pit", coins=1, prod="s"),
    _c(1, GREY, "Glassworks", coins=1, prod="g"),
    _c(1, GREY, "Press", coins=1, prod="p"),
    _c(1, RED, "Guard Tower", shields=1),
    _c(1, RED, "Stable", cost="w", shields=1, gives="horseshoe"),
    _c(1, RED, "Garrison", cost="c", shields=1, gives="sword"),
    _c(1, RED, "Palisade", coins=2, shields=1, gives="tower"),
    _c(1, GREEN, "Workshop", cost="p", science="square", vp=1),
    _c(1, GREEN, "Apothecary", cost="g", science="wheel", vp=1),
    _c(1, GREEN, "Scriptorium", coins=2, science="quill", gives="book"),
    _c(1, GREEN, "Pharmacist", coins=2, science="mortar", gives="gear"),
    _c(1, BLUE, "Theater", vp=3, gives="mask"),
    _c(1, BLUE, "Altar", vp=3, gives="moon"),
    _c(1, BLUE, "Baths", cost="s", vp=3, gives="drop"),
    _c(1, YELLOW, "Stone Reserve", coins=3, trade="s"),
    _c(1, YELLOW, "Clay Reserve", coins=3, trade="c"),
    _c(1, YELLOW, "Wood Reserve", coins=3, trade="w"),
    _c(1, YELLOW, "Tavern", gain=4, gives="vase"),
    # ---- Age II (23)
    _c(2, BROWN, "Sawmill", coins=2, prod="ww"),
    _c(2, BROWN, "Brickyard", coins=2, prod="cc"),
    _c(2, BROWN, "Shelf Quarry", coins=2, prod="ss"),
    _c(2, GREY, "Glass-Blower", prod="g"),
    _c(2, GREY, "Drying Room", prod="p"),
    _c(2, RED, "Walls", cost="ss", shields=2),
    _c(2, RED, "Horse Breeders", cost="cw", needs="horseshoe", shields=1),
    _c(2, RED, "Barracks", coins=3, needs="sword", shields=1),
    _c(2, RED, "Archery Range", cost="swp", shields=2, gives="target"),
    _c(2, RED, "Parade Ground", cost="ccg", shields=2, gives="helmet"),
    _c(2, GREEN, "Library", cost="swg", needs="book", science="quill", vp=2),
    _c(2, GREEN, "Dispensary", cost="ccs", needs="gear", science="mortar", vp=2),
    _c(2, GREEN, "School", cost="wpp", science="wheel", vp=1, gives="harp"),
    _c(2, GREEN, "Laboratory", cost="wgg", science="square", vp=1, gives="lamp"),
    _c(2, BLUE, "Statue", cost="cc", needs="mask", vp=4, gives="pillar"),
    _c(2, BLUE, "Temple", cost="wp", needs="moon", vp=4, gives="sun"),
    _c(2, BLUE, "Aqueduct", cost="sss", needs="drop", vp=5),
    _c(2, BLUE, "Rostrum", cost="sw", vp=4, gives="portico"),
    _c(2, BLUE, "Tribunal", cost="wwg", vp=5),
    _c(2, YELLOW, "Forum", coins=3, cost="c", choice="gp"),
    _c(2, YELLOW, "Caravansery", coins=2, cost="gp", choice="cws"),
    _c(2, YELLOW, "Customs House", coins=4, trade="gp"),
    _c(2, YELLOW, "Brewery", needs="", gain=6, gives="barrel"),
    # ---- Age III (20)
    _c(3, RED, "Fortifications", cost="sscp", needs="tower", shields=2),
    _c(3, RED, "Siege Workshop", cost="wwwg", needs="target", shields=2),
    _c(3, RED, "Circus", cost="ccss", needs="helmet", shields=2),
    _c(3, RED, "Arsenal", cost="cccww", shields=3),
    _c(3, RED, "Courthouse", coins=8, shields=3),
    _c(3, GREEN, "University", cost="cgp", needs="harp", science="globe", vp=2),
    _c(3, GREEN, "Observatory", cost="spp", needs="lamp", science="globe", vp=2),
    _c(3, GREEN, "Academy", cost="swgg", science="sundial", vp=3),
    _c(3, GREEN, "Study", cost="wwgp", science="sundial", vp=3),
    _c(3, BLUE, "Palace", cost="cswgg", vp=7),
    _c(3, BLUE, "Town Hall", cost="sssww", vp=7),
    _c(3, BLUE, "Obelisk", cost="ssg", vp=5),
    _c(3, BLUE, "Gardens", cost="ccww", needs="pillar", vp=6),
    _c(3, BLUE, "Pantheon", cost="cwpp", needs="sun", vp=6),
    _c(3, BLUE, "Senate", cost="ccsp", needs="portico", vp=5),
    _c(3, YELLOW, "Chamber of Commerce", cost="pp", per=GREY, per_n=3, vp=3),
    _c(3, YELLOW, "Port", cost="wgp", per=BROWN, per_n=2, vp=3),
    _c(3, YELLOW, "Armory", cost="ssg", per=RED, per_n=1, vp=3),
    _c(3, YELLOW, "Lighthouse", cost="ccg", needs="vase", per=YELLOW, per_n=1, vp=3),
    _c(3, YELLOW, "Arena", cost="csw", needs="barrel", per="wonder", per_n=2, vp=3),
    # ---- Guilds (7, three of them join Age III)
    _c(3, PURPLE, "Merchants Guild", cost="cwgp", guild="merchants"),
    _c(3, PURPLE, "Shipowners Guild", cost="csgp", guild="shipowners"),
    _c(3, PURPLE, "Builders Guild", cost="sscwg", guild="builders"),
    _c(3, PURPLE, "Magistrates Guild", cost="wwcp", guild="magistrates"),
    _c(3, PURPLE, "Scientists Guild", cost="ccww", guild="scientists"),
    _c(3, PURPLE, "Moneylenders Guild", cost="ssww", guild="moneylenders"),
    _c(3, PURPLE, "Tacticians Guild", cost="sscp", guild="tacticians"),
]
CARDS: dict[str, Card] = {c.id: c for c in _LIST}
AGE_CARDS: dict[int, list[str]] = {a: [c.id for c in _LIST if c.age == a and c.color != PURPLE] for a in (1, 2, 3)}
GUILDS: list[str] = [c.id for c in _LIST if c.color == PURPLE]
DECK_SIZE = 20
GUILDS_USED = 3
GUILD_COLOR = {"merchants": YELLOW, "magistrates": BLUE, "scientists": GREEN, "tacticians": RED}  # one colour counted
GUILD_PER_CARD = {"merchants", "magistrates", "scientists", "tacticians", "shipowners"}


@dataclass(frozen=True)
class Wonder:
    id: str
    name: str
    cost: str
    vp: int = 0
    shields: int = 0
    gain: int = 0  # coins taken from the bank
    steal: int = 0  # coins the opponent loses
    again: bool = False
    choice: str = ""  # produces one of these each turn
    destroy: str = ""  # colour of an opponent's card put in the discard
    effect: str = ""  # "library" | "mausoleum"

    def public(self) -> dict[str, Any]:
        return {k: v for k, v in self.__dict__.items() if v not in ("", 0, False)} | {"id": self.id, "name": self.name}


_W = [
    Wonder("pyramids", "The Pyramids", "sssp", vp=9),
    Wonder("great_library", "The Great Library", "wwwgp", vp=4, effect="library"),
    Wonder("hanging_gardens", "The Hanging Gardens", "wwgp", vp=3, gain=6, again=True),
    Wonder("temple_of_artemis", "The Temple of Artemis", "wsgp", gain=12, again=True),
    Wonder("mausoleum", "The Mausoleum", "ccggp", vp=2, effect="mausoleum"),
    Wonder("great_lighthouse", "The Great Lighthouse", "swpp", vp=4, choice="cws"),
    Wonder("colossus", "The Colossus", "cccg", vp=3, shields=2),
    Wonder("statue_of_zeus", "The Statue of Zeus", "cwspp", vp=3, shields=1, destroy=BROWN),
    Wonder("sphinx", "The Sphinx", "csgg", vp=6, again=True),
    Wonder("circus_maximus", "Circus Maximus", "sswg", vp=3, shields=1, destroy=GREY),
    Wonder("piraeus", "Piraeus", "csww", vp=2, choice="gp", again=True),
    Wonder("appian_way", "The Appian Way", "ccssp", vp=3, gain=3, steal=3, again=True),
]
WONDERS: dict[str, Wonder] = {w.id: w for w in _W}
WONDER_ORDER = tuple(WONDERS)
FIRST_GAME = (
    (0, ["pyramids", "great_lighthouse", "temple_of_artemis", "statue_of_zeus"]),
    (1, ["circus_maximus", "piraeus", "appian_way", "colossus"]),
)


@dataclass(frozen=True)
class Token:
    id: str
    name: str
    text: str
    vp: int = 0
    coins: int = 0
    science: str = ""


TOKENS_LIST = [
    Token("agriculture", "Agriculture", "Take 6 coins now. Worth 4 victory points.", vp=4, coins=6),
    Token("architecture", "Architecture", "Your future Wonders cost 2 fewer resources (you choose which)."),
    Token("economy", "Economy", "You gain the coins your opponent spends on trading for resources."),
    Token("law", "Law", "Counts as a scientific symbol.", science="law"),
    Token("masonry", "Masonry", "Your future blue cards cost 2 fewer resources (you choose which)."),
    Token(
        "mathematics", "Mathematics", "At the end, 3 victory points for each Progress token you own (itself included)."
    ),
    Token("philosophy", "Philosophy", "Worth 7 victory points.", vp=7),
    Token("strategy", "Strategy", "Your future red cards get 1 extra shield."),
    Token("theology", "Theology", "Your future Wonders let you play again."),
    Token(
        "urbanism", "Urbanism", "Take 6 coins now. Each building you build free by chaining gives you 4 coins.", coins=6
    ),
]
TOKENS: dict[str, Token] = {t.id: t for t in TOKENS_LIST}
TOKENS_ON_BOARD = 5

MILITARY_TOKENS = ((0, 2), (0, 5), (1, 2), (1, 5))  # (victim seat, coins): a token sits on each side of the track


# ---------------------------------------------------------------------------------------------------- layouts
@dataclass(frozen=True)
class Spot:
    row: int
    x: int  # centre, in half cards
    up: bool
    covered_by: tuple[int, ...]  # indices of the spots that lie on top of this one


def _build_layout(rows: list[tuple[list[int], bool]]) -> list[Spot]:
    flat: list[tuple[int, int, bool]] = [(r, x, up) for r, (xs, up) in enumerate(rows) for x in xs]
    spots = []
    for r, x, up in flat:
        cov = tuple(i for i, (r2, x2, _u) in enumerate(flat) if r2 == r + 1 and abs(x2 - x) == 1)
        spots.append(Spot(r, x, up, cov))
    return spots


def _row(n: int) -> list[int]:
    return [-(n - 1) + 2 * i for i in range(n)]


LAYOUTS: dict[int, list[Spot]] = {
    1: _build_layout([(_row(2), True), (_row(3), False), (_row(4), True), (_row(5), False), (_row(6), True)]),
    2: _build_layout([(_row(6), True), (_row(5), False), (_row(4), True), (_row(3), False), (_row(2), True)]),
    3: _build_layout(
        [
            (_row(2), True),
            (_row(3), False),
            (_row(4), True),
            ([-2, 2], False),
            (_row(4), True),
            (_row(3), False),
            (_row(2), True),
        ]
    ),
}


def science_of(card_ids: list[str]) -> Counter[str]:
    return Counter(CARDS[c].science for c in card_ids if CARDS[c].science)


def catalogue() -> dict[str, Any]:
    """Static data the client needs (served once from the config endpoint)."""
    return {
        "cards": {cid: c.public() for cid, c in CARDS.items()},
        "wonders": {wid: w.public() for wid, w in WONDERS.items()},
        "wonder_order": list(WONDER_ORDER),
        "tokens": {tid: t.__dict__ for tid, t in TOKENS.items()},
        "token_order": [t.id for t in TOKENS_LIST],
        "chains": list(CHAINS),
        "sciences": list(SCIENCES),
        "layouts": {
            str(age): [{"row": s.row, "x": s.x, "up": s.up, "covered_by": list(s.covered_by)} for s in spots]
            for age, spots in LAYOUTS.items()
        },
        "start_coins": START_COINS,
        "capital": CAPITAL,
        "zone_tokens": {str(k): v for k, v in ZONE_TOKENS.items()},
    }
