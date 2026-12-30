"""The 322 cards of the game as data: titles, rules in the effect language of `fx.py`, and a few flags.

Card ids follow the printed decks: QCC/QMC/QDC quests (combat/magic/diplomacy), TCD/TMD/TDD investigation, BFC foul
fate, GFC good fortune, ESC/EMC/EBC monsters (small = bronze, medium = silver, big = gold), XPGC/XPTC/XPDC/XPYC
hero development cards, XPYTC Yarpen's companions. Texts shown to players are generated from these programs
(`text.py`), so what a card does and what it says cannot drift apart."""

from __future__ import annotations

from typing import Any

from witcher.game.fx import (
    ab,
    anyl,
    battle,
    charge,
    choose,
    custom,
    delay,
    devcard,
    discard_dev,
    discard_inv,
    dvi,
    each_hero,
    fate,
    fate_each,
    fate_row,
    ffcard,
    flip,
    gfcard,
    gold,
    goldfor,
    goto,
    heal,
    hold,
    hurt,
    ifhero,
    ifn,
    inv,
    keep_trait,
    lead,
    losevp,
    may,
    others,
    place,
    proof,
    reveal,
    rfate,
    roll,
    spend,
    task,
    times,
    travel,
    unfate,
    vp,
    war,
    wound_row,
)

Card = dict[str, Any]
QUEST: dict[str, Card] = {}
INV: dict[str, Card] = {}
FATE: dict[str, Card] = {}
GOOD: dict[str, Card] = {}
MONSTER: dict[str, Card] = {}
DEV: dict[str, Card] = {}
COMPANION: dict[str, Card] = {}
TIER_OF = {"S": "bronze", "M": "silver", "B": "gold"}
DECK_COL = {"c": "r", "m": "b", "d": "p"}  # quest deck -> its colour
COL_DECK = {col: deck for deck, col in DECK_COL.items()}

# ------------------------------------------------------------------------------------------------ quests
# req: proofs {r,b,p} or gold {g}. sides: (vp, kind, arg): go place | lead {col: n} | gold n | defeat.
# sup: what a helper pays in the owner's location: leads {col: 3} or gold {g: 3}.


def _q(
    cid: str,
    title: str,
    loc: str,
    req: dict[str, int],
    vp: int,
    cons: list,
    sides: list,
    sup: dict[str, int],
    fight: Any = None,
) -> None:
    QUEST[cid] = {
        "id": cid,
        "title": title,
        "loc": loc,
        "req": req,
        "vp": vp,
        "cons": cons,
        "sides": sides,
        "sup": sup,
        "fight": fight,
        "deck": cid[1].lower(),
    }


def _go(vp: int, place: str) -> tuple:
    return (vp, "go", place)


def _pay(vp: int, **c: int) -> tuple:
    return (vp, "lead", c)


def _gp(vp: int, n: int) -> tuple:
    return (vp, "gold", n)


def _df(vp: int) -> tuple:
    return (vp, "defeat", None)


P3, B3, R3, G3 = {"p": 3}, {"b": 3}, {"r": 3}, {"g": 3}

_q(
    "QCC_1",
    "Worlds Collide",
    "Ard Carraigh",
    {"p": 1, "r": 1},
    16,
    [gfcard(2), devcard(), fate(2), war()],
    [_go(3, "Brokilon"), _pay(3, p=2)],
    P3,
)
_q(
    "QCC_2",
    "Valley of Plenty",
    "Wyzima",
    {"p": 1, "r": 1},
    16,
    [gfcard(2), heal(1), unfate(1)],
    [_df(3), _gp(2, 2)],
    P3,
)
_q(
    "QCC_3",
    "The Magic of Beauty",
    "Shaerrawedd",
    {"b": 1, "r": 1},
    12,
    [gfcard(3)],
    [_pay(4, r=3), _go(3, "Brokilon")],
    B3,
)
_q(
    "QCC_4",
    "A Night at the Library",
    "Oxenfurt",
    {"b": 1, "r": 1},
    12,
    [gfcard(), anyl(2)],
    [_go(3, "Kaer Morhen"), _pay(4, b=3)],
    B3,
    battle(5, 5, swbad=[fate(2)], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_5",
    "Of Dwarven Make",
    "Mahakam",
    {"b": 1, "r": 1},
    12,
    [gfcard(), gold(2)],
    [_go(3, "Dol Blathanna"), _df(3)],
    R3,
)
_q(
    "QCC_6",
    "Decimated Partisans",
    "Novigrad",
    {"r": 2},
    8,
    [gfcard(), goto("Cintra"), war()],
    [_go(3, "Mahakam"), _pay(4, r=3)],
    P3,
    battle(3, 0, swbad=[war()]),
)
_q(
    "QCC_7",
    "Crow Pass",
    "Tretogor",
    {"r": 2},
    8,
    [gfcard(), gold(2), flip("all")],
    [_go(3, "Maribor"), _gp(4, 4)],
    B3,
    battle(5, 3, swbad=[custom("place_short", "bronze")], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_8",
    "The Road of No Return",
    "Duén Canell",
    {"r": 2},
    8,
    [gfcard(), place("silver")],
    [_go(3, "Mahakam"), _pay(5, b=4)],
    P3,
    battle(4, 3, swbad=[delay()], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_9",
    "A Noble Beast",
    "Ellander",
    {"p": 1, "r": 1},
    16,
    [gfcard(), devcard(), place("silver", "each")],
    [_go(3, "Kaer Morhen"), _pay(3, b=2)],
    P3,
    battle(4, 3, swbad=[fate(3)], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_10",
    "The Citizens of Ys",
    "Cintra",
    {"b": 1, "r": 1},
    12,
    [gfcard(), flip("all")],
    [_go(3, "Mahakam"), _df(3)],
    B3,
    battle(5, 3, swok=[gold(4)], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_11",
    "The Tower Ruins",
    "Jaruga",
    {"p": 1, "r": 1},
    16,
    [gfcard(), charge(1, 2)],
    [_pay(3, b=2), _pay(3, p=2)],
    R3,
    battle(5, 3, swbad=[discard_dev(1)], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_12",
    "Going Rogue",
    "Rivia",
    {"r": 2},
    8,
    [gfcard(), hurt(1)],
    [_pay(5, p=4), _go(3, "Cintra")],
    R3,
    battle(4, 3, swbad=[war()], shbad=[hurt(1, per=True)]),
)
_q(
    "QCC_13",
    "A Natural Reaction",
    "Kaer Morhen",
    {"b": 1, "r": 1},
    12,
    [gfcard(), fate()],
    [_pay(3, p=2), _go(3, "Mahakam")],
    G3,
    battle(5, 2, swbad=[war(), each_hero(hurt(2), region=True)], shbad=[hurt(2)]),
)
_q(
    "QCC_14",
    "Stranger in Danger",
    "Brokilon",
    {"r": 2},
    8,
    [gfcard(), place("bronze", "each")],
    [_gp(3, 3), _pay(5, b=4)],
    G3,
    battle(4, 3, swbad=[fate_each("all")], shbad=[hurt(s=2)]),
)
_q(
    "QCC_15",
    "The Viy of Maribor",
    "Maribor",
    {"r": 2},
    8,
    [gfcard()],
    [_pay(5, p=4), _gp(3, 3)],
    B3,
    battle(3, 3, swbad=[place("gold")], shbad=[hurt(s=1, per=True)]),
)
_q(
    "QCC_16",
    "The Wolfwrangler",
    "Vengerberg",
    {"b": 1, "r": 1},
    12,
    [gfcard(), lead("b", "b")],
    [_df(3), _pay(4, b=3)],
    G3,
    battle(5, 3, swbad=[place("silver", "other", 3)], shbad=[hurt(1, per=True)]),
)

_q(
    "QMC_1",
    "Blessing the Land",
    "Wyzima",
    {"r": 1, "b": 1},
    16,
    [gfcard(), charge(2, 1), war(2)],
    [_gp(2, 2), _pay(3, b=2)],
    G3,
)
_q(
    "QMC_2",
    "The Rat King",
    "Tretogor",
    {"r": 1, "b": 1},
    16,
    [gfcard(), charge(1, 1), gold(2), custom("rat_king")],
    [_go(3, "Oxenfurt"), _gp(2, 2)],
    R3,
)
_q(
    "QMC_3",
    "Love's Melancholies",
    "Oxenfurt",
    {"p": 1, "b": 1},
    12,
    [gfcard(), charge(1, 1)],
    [_pay(4, p=3), _pay(3, b=2)],
    P3,
)
_q(
    "QMC_4",
    "The Little Siren",
    "Jaruga",
    {"p": 1, "b": 1},
    12,
    [gfcard(), gold(3), war()],
    [_go(3, "Kaer Morhen"), _pay(4, r=3)],
    B3,
)
_q(
    "QMC_5",
    "The Lost City of Ys",
    "Kaer Morhen",
    {"b": 2},
    8,
    [gfcard(), fate(), war()],
    [_go(3, "Duén Canell"), _pay(5, p=4)],
    P3,
)
_q("QMC_6", "Defense Contract", "Ard Carraigh", {"b": 2}, 8, [gfcard(), war()], [_go(3, "Oxenfurt"), _pay(5, b=4)], G3)
_q(
    "QMC_7",
    "Accursed Jewelry",
    "Cintra",
    {"b": 2},
    8,
    [gfcard(), each_hero(roll(bad=[hurt(1)]))],
    [_go(3, "Mahakam"), _pay(5, p=4)],
    G3,
)
_q(
    "QMC_8",
    "The Dwarven Elder",
    "Mahakam",
    {"p": 1, "b": 1},
    12,
    [gfcard(), charge(1, 1), delay()],
    [_go(3, "Novigrad"), _pay(4, p=3)],
    G3,
)
_q(
    "QMC_9",
    "Naval Reconnaissance",
    "Cintra",
    {"r": 1, "b": 1},
    16,
    [gfcard(), inv(None, 1), fate(2)],
    [_go(3, "Novigrad"), _pay(3, r=2)],
    P3,
)
_q("QMC_10", "Flesh to Stone", "Brokilon", {"b": 2}, 8, [gfcard(), discard_inv(1)], [_pay(5, p=4), _gp(4, 4)], B3)
_q(
    "QMC_11",
    "The Source of Fisstech",
    "Dol Blathanna",
    {"r": 1, "b": 1},
    16,
    [gfcard(), anyl(1), war()],
    [_go(3, "Brokilon"), _pay(3, r=2)],
    P3,
)
_q(
    "QMC_12",
    "A Riddle of Steel",
    "Shaerrawedd",
    {"b": 2},
    8,
    [gfcard(), hurt(2)],
    [_go(3, "Mahakam"), _pay(5, r=4)],
    G3,
)
_q(
    "QMC_13",
    "A Well-Guarded Secret",
    "Maribor",
    {"p": 1, "b": 1},
    12,
    [gfcard(), inv(None, 1), fate(2), fate_each("others")],
    [_go(3, "Novigrad"), _pay(3, b=2)],
    P3,
)
_q(
    "QMC_14",
    "Melitele's Grace",
    "Ellander",
    {"p": 1, "b": 1},
    12,
    [gfcard(), inv(None, 1), rfate("mine")],
    [_go(3, "Duén Canell"), _pay(4, b=3)],
    P3,
)
_q("QMC_15", "The Falcon", "Vengerberg", {"b": 2}, 8, [gfcard(), gold(3)], [_go(3, "Oxenfurt"), _pay(5, p=4)], P3)
_q(
    "QMC_16",
    "The Last Wish",
    "Tretogor",
    {"p": 1, "b": 1},
    12,
    [gfcard(2), unfate("all", "each_region")],
    [_pay(4, b=3), _pay(3, p=2)],
    R3,
)

_q(
    "QDC_1",
    "The Mad Priest",
    "Tretogor",
    {"r": 1, "p": 1},
    16,
    [gfcard(), devcard(), inv("p", 1), battle(0, 3, shbad=[hurt(2)])],
    [_go(3, "Mahakam"), _pay(3, b=2)],
    R3,
)
_q(
    "QDC_2",
    "By Your Command",
    "Duén Canell",
    {"p": 2},
    8,
    [gfcard(), goto("Brokilon"), delay()],
    [_pay(4, p=3), _gp(4, 4)],
    B3,
)
_q(
    "QDC_3",
    "Southern Reconnaissance",
    "Rivia",
    {"g": 13},
    12,
    [gfcard(), inv("p", 1), hurt(1), war()],
    [_go(3, "Cintra"), _pay(3, r=2)],
    G3,
)
_q(
    "QDC_4",
    "A Princely Jewel",
    "Ellander",
    {"b": 1, "p": 1},
    12,
    [gfcard(), gold(3), heal(1)],
    [_go(3, "Mahakam"), _pay(4, p=3)],
    G3,
)
_q(
    "QDC_5",
    "The Second Coming of Lilith",
    "Tretogor",
    {"b": 1, "p": 1},
    12,
    [gfcard(), devcard(), unfate(1), unfate(1, "region")],
    [_pay(4, b=3), _go(3, "Vengerberg")],
    B3,
)
_q(
    "QDC_6",
    "A Spy in Maribor",
    "Maribor",
    {"r": 1, "p": 1},
    16,
    [gfcard(), inv("p", 1), fate_each("others")],
    [_go(3, "Shaerrawedd"), _gp(2, 2)],
    B3,
)
_q(
    "QDC_7",
    "We, the People of Oxenfurt",
    "Oxenfurt",
    {"p": 2},
    8,
    [gfcard(), heal(1), delay()],
    [_gp(4, 4), _pay(5, b=4)],
    G3,
)
_q(
    "QDC_8",
    "Brother Against Brother",
    "Brokilon",
    {"r": 1, "p": 1},
    16,
    [gfcard(2), custom("pull_fate")],
    [_pay(3, r=2), _pay(3, b=2)],
    P3,
)
_q(
    "QDC_9",
    "A Very Precious Cargo",
    "Jaruga",
    {"b": 1, "p": 1},
    12,
    [gfcard(), inv(None, 1), flip("all")],
    [_pay(4, p=3), _go(3, "Cintra")],
    B3,
)
_q(
    "QDC_10",
    "Flames Will Devour Your Painted Tales",
    "Novigrad",
    {"p": 2},
    8,
    [gfcard(), roll(ok=[gold(3)])],
    [_go(3, "Vengerberg"), _go(3, "Jaruga")],
    R3,
)
_q(
    "QDC_11",
    "The Gift of Tongues",
    "Wyzima",
    {"b": 1, "p": 1},
    12,
    [gfcard(), devcard(), war()],
    [_go(3, "Kaer Morhen"), _gp(4, 4)],
    P3,
)
_q(
    "QDC_12",
    "Mysterious Fires",
    "Cintra",
    {"b": 1, "p": 1},
    12,
    [gfcard(2), hurt(2)],
    [_pay(3, b=3), _go(3, "Vengerberg")],
    B3,
)
_q(
    "QDC_13",
    "'Til You Drop",
    "Ard Carraigh",
    {"p": 2},
    8,
    [gfcard(), fate(2)],
    [_go(3, "Mahakam"), _go(3, "Jaruga")],
    G3,
)
_q(
    "QDC_14",
    "Blood in the Valley of Flowers",
    "Dol Blathanna",
    {"r": 1, "p": 1},
    16,
    [gfcard(), devcard(), place("bronze", "mine", 2), place("silver", "adj")],
    [_pay(3, b=2), _go(3, "Wyzima")],
    R3,
)
_q(
    "QDC_15",
    "The Voice of Reason",
    "Shaerrawedd",
    {"p": 2},
    8,
    [gfcard(), custom("remove_enemy")],
    [_pay(4, r=3), _gp(4, 4)],
    P3,
)
_q(
    "QDC_16",
    "The Belletyn Accords",
    "Vengerberg",
    {"p": 2},
    8,
    [gfcard(), place("silver"), war()],
    [_pay(5, p=4), _pay(4, b=3)],
    G3,
)

# ------------------------------------------------------------------------------------------------ investigation
LODGE, NILF, AEN, VI = "Lodge of Sorceresses", "Nilfgaard", "Aen Seidhe", "Valuable Information"


def _i(cid: str, title: str, ops: list, sb: bool = False, trait: str | None = None) -> None:
    INV[cid] = {
        "id": cid,
        "title": title,
        "ops": ops,
        "setback": sb,
        "trait": trait,
        "col": {"C": "r", "M": "b", "D": "p"}[cid[1]],
    }


# -- red (combat)
_i("TCD_1", "Unexpected Trouble", [lead("r"), battle(2, 2, swok=[gfcard()], shbad=[spend(r=1)])])
_i(
    "TCD_2",
    "Monster On the Loose",
    [lead("r"), battle(3, 3, swok=[devcard()], swbad=[place("silver")], shok=[lead("r")])],
)
_i("TCD_3", "Landslide!", [choose([hurt(1)], [delay()])], sb=True)
_i("TCD_4", "An Itinerant Merchant", [battle(2, 0, swok=[lead("r"), gold(2)], swbad=[spend(g=1)])])
_i(
    "TCD_5",
    "A Beast in the Foothills",
    [may(delay(), battle(4, 3, swok=[vp(1), gold(3), gfcard()], shbad=[hurt(s=1, per=True)]))],
)
_i("TCD_6", "Tavern Brawl", [lead("r"), choose([fate()], [battle(3, 2, swok=[gfcard()], shbad=[hurt(1), fate()])])])
_i(
    "TCD_7",
    "A Talk with the City Guard",
    [lead("r"), may(delay(), battle(3, 3, swok=[vp(2)], shbad=[hurt(1, per=True)]))],
)
_i("TCD_8", "An Ignoble Offer", [choose([gfcard()], [gold(4), ffcard()])])
_i("TCD_9", "A Lucrative Contract", [lead("r"), may(delay(), battle(3, 3, swok=[gold(5)], shbad=[hurt(1, per=True)]))])
_i("TCD_10", "Mysterious Ruins", [lead("r"), may(delay(), battle(2, 3, swok=[lead("r", "b")], shbad=[hurt(2)]))])
_i("TCD_11", "Through Twisting Streets", [lead("r"), may(delay(), reveal(None, 5))])
_i("TCD_12", "Prepare for Battle", [lead("r"), roll(ok=[devcard(3, 1)])])
_i("TCD_13", "Protector of the People", [lead("r"), battle(2, 0, swok=[custom("protector")])])
_i("TCD_14", "Fevered Contemplation", [task("act", ("rest", {"any": 1}), lead("r", "r", "r"))])
_i("TCD_15", "Turning the Tables", [lead("r"), roll(ok=[lead("r"), unfate(1)])])
_i("TCD_16", "In Pursuit", [lead("r"), task("act", ("travel2", {}), lead("r", "r"))])
_i("TCD_17", "Local Investigation", [lead("r"), goldfor(3, "each", lead("r"))])
_i("TCD_18", "Royal Assistance", [choose([lead("r", "r")], [lead("p", "p")])])
_i("TCD_19", "A Clear Trail", [roll(3, ok=[lead("r")], none=[hurt(2)])])
_i("TCD_20", "The Legend of the Graveyard Tarantula", [lead("r"), place("gold", "any")])
_i("TCD_21", "Archery Training", [custom("archery")])
_i("TCD_22", "Zoltan's Anecdotes", [lead("rbp", "r")])
_i("TCD_23", "The Sound of Silence", [task("defeat", "any", lead("r"), devcard())])
_i("TCD_24", "The Dungeon Keeper's Tales", [lead("r")])
_i("TCD_25", "An Evening with Regis", [task("defeat", "bronze", vp(1), lead("r"))])
_i("TCD_26", "A Meeting with a Bounty Hunter", [task("defeat", "silver", vp(1), lead("r"))])
_i("TCD_27", "A Meeting with Toruviel", [task("defeat", "silver", vp(2), lead("r"))])
_i("TCD_28", "A Meeting with Lambert", [task("defeat", "gold", vp(3), lead("r", "r"))])
_i("TCD_29", "Journey to Kaer Morhen", [task("go", "Kaer Morhen", lead("r"), devcard())])
_i("TCD_30", "Dreams of the Past", [task("go", "Rivia", lead("r"), gfcard())])
_i("TCD_31", "Poisonous Bite", [battle(0, 3, shbad=[hurt(s=1)])], sb=True)
_i("TCD_32", "Red Herring", [choose([spend(r=1)], [delay()])], sb=True)
_i(
    "TCD_33",
    "Lies and Slander",
    [choose([delay()], [battle(4, 3, swbad=[ffcard(), delay()], shok=[lead("p")])])],
    sb=True,
)
_i("TCD_34", "Trouble with the Guard", [choose([spend(g=2)], [delay()])], sb=True)
_i("TCD_35", "Shadows of the Past", [battle(0, 4, shbad=[wound_row("travel")])], sb=True)
_i("TCD_36", "Sore Joints", [hold("sore_joints")], sb=True)
_i("TCD_37", "Dijkstra's Thugs", [battle(4, 0, swbad=[hurt(1), custom("clear_charges")])], sb=True)
_i("TCD_38", "A Ploughing Drunk", [choose([spend(p=1)], [delay()])], sb=True)
_i(
    "TCD_39",
    "Dangerous Travel",
    [hold("dangerous_travel", battle(3, swbad=[custom("no_move"), wound_row("travel", True)]))],
    sb=True,
)
_i("TCD_40", "Fierce Creatures", [times("enemy_region", lead("r")), place("any", "any")])
# -- blue (magic)
_i("TMD_1", "Secrets of the Lodge", [roll(ok=[times("lodge", lead("b"))]), keep_trait()], trait=LODGE)
_i("TMD_2", "Meeting with Philippa Eilhart", [task("go", "Wyzima", lead("b", "b"), gfcard())], trait=LODGE)
_i("TMD_3", "The Lodge Library", [times("lodge", lead("b")), keep_trait()], trait=LODGE)
_i("TMD_4", "The Lodge Convenes", [times("lodge", choose([lead("b")], [charge(1, 1)])), keep_trait()], trait=LODGE)
_i("TMD_5", "A Chat with Keira", [times("lodge", lead("b")), ifn("lodge", 3, inv("b", 1)), keep_trait()], trait=LODGE)
_i(
    "TMD_6",
    "A Message from Sabrina Glevissig",
    [task("act", ("develop", {}), roll(ok=[lead("b", "b", "b")]))],
    trait=LODGE,
)
_i("TMD_7", "Council from the South", [roll(ok=[times("nilf", lead("b"))]), keep_trait()], trait=NILF)
_i("TMD_8", "Nilfgaard Tales", [task("go", "Cintra", lead("b", "b"), gfcard())], trait=NILF)
_i("TMD_9", "Southern Merchants", [times("nilf", lead("b")), keep_trait()], trait=NILF)
_i("TMD_10", "A Conversation with Fringilla Vigo", [times("lodge+nilf", lead("b")), keep_trait()], trait=NILF)
_i("TMD_11", "Shipment from Nilfgaard", [times("nilf", choose([lead("b")], [gold(1)])), keep_trait()], trait=NILF)
_i("TMD_12", "Nilfgaard Messenger", [task("act", ("investigate", {}), roll(ok=[lead("b", "b", "b")]))], trait=NILF)
_i("TMD_13", "Elven Ruins", [roll(ok=[times("aen", lead("b"))]), keep_trait()], trait=AEN)
_i("TMD_14", "The Legend of the Elder Blood", [task("go", "Shaerrawedd", lead("b", "b"), devcard())], trait=AEN)
_i("TMD_15", "Ancient Markings", [times("aen", lead("b")), keep_trait()], trait=AEN)
_i(
    "TMD_16",
    "Echoes of Prophecy",
    [times("aen", choose([lead("b")], [custom("fate_to_region")])), keep_trait()],
    trait=AEN,
)
_i(
    "TMD_17",
    "Road of the Aen Seidhe",
    [times("aen", lead("b")), ifn("aen", 3, may(travel((1, 2)))), keep_trait()],
    trait=AEN,
)
_i("TMD_18", "Elven Ritual", [task("act", ("rest", {}), choose([lead("b", "b", "b")], [devcard()]))], trait=AEN)
_i("TMD_19", "A Breakthrough", [hold("breakthrough")])
_i("TMD_20", "Urgent Pursuit", [hold("urgent_pursuit")])
_i("TMD_21", "Desperate Search", [reveal(None, 5, "all")])
_i("TMD_22", "A Night of Study", [reveal("b", 5, "one")])
_i("TMD_23", "Communion with the Dead", [roll(3, ok=[lead("b"), war()])])
_i("TMD_24", "Clandestine Meeting", [inv("b", 3, pick=1)])
_i("TMD_25", "Visit to the Antiquary", [goldfor(3, "roll", lead("b"))])
_i("TMD_26", "Meeting with a Friend", [lead("b"), task("go", "Rivia", lead("r"), gfcard())])
_i("TMD_27", "The Eastern Road", [lead("b"), task("go", "Dol Blathanna", lead("b"), devcard())])
_i("TMD_28", "Witcher Knowledge", [lead("b"), task("go", "Kaer Morhen", lead("r"), heal("all"))])
_i("TMD_29", "Wisdom of Nature", [lead("b"), task("go", "Duén Canell", lead("p"), gfcard())])
_i("TMD_30", "Northern Cunning", [lead("b"), task("go", "Novigrad", anyl(1), gold(3))])
_i(
    "TMD_31",
    "Zerrikanian Assassin",
    [war(), fate_row("travel"), battle(2, 2, swok=[lead("r")], swbad=[fate()], shbad=[hurt(1)])],
    sb=True,
)
_i("TMD_32", "Dimeritium Trap", [roll(3, bad=[discard_dev(1, "Spell")])], sb=True)
_i("TMD_33", "Terrible News", [lead("r"), war(), discard_inv(1)], sb=True)
_i("TMD_34", "Arcane Assault", [battle(0, 2, 2, shok=[lead("b")], shbad=[hurt(1)], spbad=[hurt(2, per=True)])], sb=True)
_i("TMD_35", "A Dead End", [discard_inv(1), fate()], sb=True)
_i(
    "TMD_36",
    "The Wild Hunt",
    [battle(0, 2, 2, shok=[lead("b")], shbad=[fate()], spbad=[custom("drain_charges", 2, True)])],
    sb=True,
)
_i(
    "TMD_37",
    "Occultists",
    [battle(1, 1, 2, swbad=[fate()], shbad=[hurt(1)], spok=[lead("p")], spbad=[discard_inv(1)])],
    sb=True,
)
_i("TMD_38", "Savolla", [roll(3, bad=[choose([discard_inv(1)], [discard_dev(1)])])], sb=True)
_i("TMD_39", "Deceived", [roll(3, bad=[choose([spend(any=1)], [hurt(1)])])], sb=True)
_i("TMD_40", "Rience", [roll(3, bad=[choose([spend(g=1)], [fate()])])], sb=True)
# -- purple (diplomacy)
_i("TDD_1", "A Chance to Make Some Coin", [lead("p"), task("discard_vi", "any", times("discarded", gold(5)))], trait=VI)
_i("TDD_2", "An Unexpected Twist", [task("discard_vi", "any", times("discarded", gfcard(2)))], trait=VI)
_i("TDD_3", "An Interesting Discussion", [lead("p"), task("discard_vi", "one", unfate("all"), unfate("all", "region"))])
_i("TDD_4", "Some Unexpected Information", [keep_trait()], trait=VI)
_i("TDD_5", "A Little Intimidation", [choose([spend(r=1), keep_trait()], [lead("p")])], trait=VI)
_i("TDD_6", "Grains of Truth", [choose([spend(g=1), keep_trait()], [lead("p")])], trait=VI)
_i("TDD_7", "A Good Conversation", [choose([spend(p=1), keep_trait()], [lead("p")])], trait=VI)
_i("TDD_8", "A Cryptic Letter", [choose([spend(b=1), keep_trait()], [lead("p")])], trait=VI)
_i("TDD_9", "Dark Secrets", [choose([fate(), keep_trait()], [lead("p")])], trait=VI)
_i("TDD_10", "Prison Visit", [choose([delay(), keep_trait()], [lead("p")])], trait=VI)
_i("TDD_11", "Carmen's in Trouble", [lead("p"), may(delay(), gfcard())])
_i("TDD_12", "A Plea for Help", [lead("p"), may(spend(g=2), gfcard())])
_i("TDD_13", "Anezka's Task", [lead("p"), may(spend(b=1), gold(2), devcard())])
_i("TDD_14", "Hide and Seek", [lead("p"), hold("hide_seek")])
_i("TDD_15", "Warning the Princess", [lead("p"), task("go", "Cintra", lead("p"), devcard())])
_i("TDD_16", "An Unexpected Lead", [lead("p"), task("go", "Rivia", lead("b", "r"))])
_i("TDD_17", "A Drunken Dwarf", [lead("p"), task("go", "Mahakam", lead("p"), gold(2))])
_i("TDD_18", "Elven Mobilization", [lead("p"), task("go", "Dol Blathanna", lead("b"), devcard())])
_i("TDD_19", "Foltest's Man", [lead("p"), task("go", "Wyzima", lead("r", "p"))])
_i("TDD_20", "An Eastern Accent", [lead("p"), task("go", "Ard Carraigh", lead("p"), gfcard())])
_i("TDD_21", "Crispin the Pawnbroker", [lead("p"), choose([spend(g=2), gfcard()], [dvi(1), anyl(3)], [])])
_i("TDD_22", "A Deal with the Enemy", [lead("p"), choose([war(), custom("swap3")], [war(), dvi(1), gold(5)], [])])
_i(
    "TDD_23",
    "A Visit to the Market",
    [lead("p"), task("discard_vi", "any", times("discarded", custom("lead_same", 3)))],
)
_i("TDD_24", "Foul Play", [lead("p", "p", "p"), fate(), place("silver")])
_i("TDD_25", "No Regrets", [lead("p", "p", "p"), spend(g=2), war()])
_i("TDD_26", "Night on the Town", [lead("p"), battle(2, 2, 1, swok=[lead("r")], spok=[lead("b")], shbad=[hurt(1)])])
_i("TDD_27", "Cover Your Tracks", [lead("p"), roll(ok=[choose([unfate(1)], [unfate(1, "region")])]), rfate("any")])
_i("TDD_28", "Unsettling News", [lead("p"), rfate("adj", able=True)])
_i(
    "TDD_29",
    "Nilfgaard's Spies Tighten the Net",
    [lead("p"), others(fate_row("travel")), choose([spend(g=2)], [fate()])],
)
_i("TDD_30", "The Talk of the Town", [fate_row("investigate"), ifhero("dandelion", fate_row("special"))], sb=True)
_i("TDD_31", "Roving Bands of Deserters", [rfate("mine"), place("silver")], sb=True)
_i("TDD_32", "Clueless", [choose([spend(any=3)], [discard_dev(1)]), war()], sb=True)
_i("TDD_33", "Giverna", [war(), ifhero("dandelion", spend(any=1))], sb=True)
_i("TDD_34", "Rivetta", [spend(g=1), ifhero("dandelion", spend(g=2))], sb=True)
_i(
    "TDD_35",
    "Taliss",
    [rfate("any"), place("bronze", "any"), place("silver", "any"), ifhero("dandelion", heal("all"), unfate("all"))],
    sb=True,
)
_i(
    "TDD_36",
    "Countess De Luxiov",
    [fate_row("travel"), fate_row("rest"), ifhero("dandelion", choose([gold(1)], [heal(1)]))],
    sb=True,
)
_i("TDD_37", "Miriam", [delay(), ifhero("dandelion", gfcard())], sb=True)
_i("TDD_38", "Leah", [hurt(1), ifhero("dandelion", choose([hurt(1)], [fate(2)]))], sb=True)
_i("TDD_39", "Hannah", [spend(any=2), ifhero("dandelion", gfcard())], sb=True)
_i("TDD_40", "An Ally among Enemies", [task("discard_vi", "one", custom("ally"))])

# standing effects of kept cards (investigation and foul fate): when they fire is in the engine (`Game.fire`)
HELD: dict[str, dict[str, Any]] = {
    "sore_joints": {"title": "Sore Joints"},
    "dangerous_travel": {"title": "Dangerous Travel"},
    "breakthrough": {"title": "A Breakthrough", "max": 2},
    "urgent_pursuit": {"title": "Urgent Pursuit", "max": 3},
    "hide_seek": {"title": "Hide and Seek"},
    "bad_luck": {"title": "Bad Luck!"},
    "time_running": {"title": "Time Is Running Out"},
    "unexpected_enemy": {"title": "An Unexpected Enemy"},
    "restless": {"title": "Restless Nights"},
}

# ------------------------------------------------------------------------------------------------ foul fate


def _f(cid: str, title: str, ops: list) -> None:
    FATE[cid] = {"id": cid, "title": title, "ops": ops}


_f("BFC_1", "An Unfortunate Accident", [hurt(1)])
_f("BFC_2", "Bad Luck!", [hold("bad_luck")])
_f("BFC_3", "Poisoned!", [custom("poisoned")])
_f("BFC_4", "Angry Mob", [choose([delay()], [fate()])])
_f("BFC_5", "An Apparition", [custom("apparition")])
_f("BFC_6", "A Shadow", [fate(2)])
_f("BFC_7", "Stalked by Fear", [rfate("mine")])
_f("BFC_8", "Betrayal!", [custom("betrayal")])
_f("BFC_9", "Bandits", [choose([spend(g=2)], [battle(0, 3, shbad=[hurt(2)])])])
_f("BFC_10", "Dijkstra's Henchmen", [spend(any=2)])
_f("BFC_11", "Illness", [choose([hurt(s=1)], [discard_dev(1)])])
_f("BFC_12", "Downpour", [delay(), fate()])
_f("BFC_13", "A Blizzard Descends", [delay(), fate_each("region")])
_f("BFC_14", "Creature of Legend", [place("gold", "mine", 1, True)])
_f("BFC_15", "Missing Caravan", [place("gold")])
_f("BFC_16", "Danger at Every Turn", [place("bronze"), place("bronze", "adj")])
for _n in (17, 18, 19, 20):
    _f(f"BFC_{_n}", "Phew!", [])
_f("BFC_21", "Foul Creature", [place("silver", "mine", 1, True)])
_f("BFC_22", "Disturbing News", [fate(), custom("disturbing_news")])
for _n in (23, 24, 25, 26):
    _f(f"BFC_{_n}", "War at Your Doorstep", [war()])
_f("BFC_27", "Dark Times", [custom("dark_times")])
_f("BFC_28", "Deserters", [rfate("mine"), battle(3, 0, swbad=[hurt(1)])])
_f("BFC_29", "The Plague", [custom("plague")])
_f("BFC_30", "Dijkstra's Men Are on the Prowl", [rfate("each_free")])
_f("BFC_31", "Blackmail", [fate(), custom("blackmail")])
_f("BFC_32", "Full Moon", [custom("full_moon")])
_f("BFC_33", "Dangers Multiply", [custom("multiply")])
_f("BFC_34", "Dangerous Times", [each_hero(roll(bad=[hurt(1)]))])
_f("BFC_35", "Bushwhacked!", [choose([spend(any=2)], [battle(3, 0, swbad=[spend(any=2), delay()])])])
_f("BFC_36", "Time Is Running Out", [hold("time_running")])
_f("BFC_37", "An Unexpected Enemy", [hold("unexpected_enemy")])
_f("BFC_38", "Despair", [losevp(2), custom("lose_most_vp", 2)])
_f("BFC_39", "Restless Nights", [hold("restless")])
_f("BFC_40", "Failure", [losevp(2), others(choose([losevp(1)], [fate()]))])

# ------------------------------------------------------------------------------------------------ monsters


def _m(cid: str, title: str, att: int, de: int, sp: int = 0, **cl: list) -> None:
    MONSTER[cid] = {"id": cid, "title": title, "att": att, "def": de, "sp": sp, "tier": TIER_OF[cid[1]], "clauses": cl}


_m("ESC_1", "Ghoul", 3, 0, swok=[lead("r")], swbad=[flip(1)])
_m("ESC_2", "Drowner", 2, 0, before=[hurt(1)], swok=[vp(1)], swbad=[custom("monster_move")])
_m("ESC_3", "Nilfgaardian", 3, 2, before=[war()], swok=[vp(1)], shbad=[hurt(1)])
_m("ESC_4", "Bandit", 2, 1, before=[spend(g=1)], swok=[gold(1)], shbad=[hurt(1)])
_m("ESC_5", "Echinops", 1, 3, shbad=[hurt(1)])
_m("ESC_6", "Phantom", 0, 0, 1, before=[fate()], spok=[vp(1)])
_m("ESC_7", "Wolf", 2, 1, before=[war()], swbad=[fate()], shbad=[hurt(1)])
_m("ESC_8", "Cockatrice", 2, 1, swok=[gold(1)], swbad=[delay()], shbad=[delay()])
_m("ESC_9", "Bear", 3, 2, swok=[heal(1)], shbad=[hurt(1)])
_m("ESC_10", "Nekker", 2, 2, swok=[gold(1)], swbad=[place("silver")], shbad=[hurt(1)])
_m("ESC_11", "Band of Thieves", 3, 0, before=[spend(g=1)], swok=[gold(1)], swbad=[fate()])
_m("EMC_1", "Arachas", 3, 3, before=[rfate("mine")], swok=[gold(1)], shbad=[hurt(s=1)])
_m("EMC_2", "Kikimore", 4, 2, swok=[vp(1)], shbad=[hurt(1, per=True)])
_m("EMC_3", "Band of Thieves", 3, 2, before=[each_hero(spend(g=1), region=True)], swok=[gold(2)], shbad=[hurt(1)])
_m("EMC_4", "Wraith", 0, 3, 1, before=[delay()], spok=[unfate(1)], shbad=[fate()])
_m("EMC_5", "Barghest", 3, 3, swok=[vp(1)], shbad=[hurt(s=1)])
_m("EMC_6", "Troll", 4, 3, swok=[vp(2)], shbad=[hurt(2)])
_m("EMC_7", "Siren", 4, 2, swok=[vp(1)], shbad=[hurt(1), fate()])
_m("EMC_8", "Harpy", 3, 3, swok=[vp(1), gold(1)], shbad=[hurt(1, 1)])
_m("EMC_9", "Fleder", 3, 2, before=[hurt(1)], swok=[vp(1), gold(1)], shbad=[hurt(s=1)])
_m("EMC_10", "Endraga", 2, 3, swbad=[custom("monster_move")], shbad=[hurt(s=1)])
_m("EMC_11", "Gravier", 3, 2, before=[fate()], swok=[vp(1)], shbad=[hurt(s=1)])
_m("EBC_1", "Griffin", 4, 4, swok=[vp(2), gold(1)], shbad=[hurt(1, 1)])
_m("EBC_2", "Nidhogg", 5, 4, before=[hurt(s=1)], swok=[vp(3)], shbad=[hurt(1, per=True)])
_m("EBC_3", "Striga", 5, 5, swok=[vp(3), gold(2)], shbad=[hurt(1, per=True)])
_m("EBC_4", "Elemental", 3, 4, before=[each_hero(hurt(s=1), region=True)], swok=[vp(2)], shbad=[hurt(s=1)])
_m("EBC_5", "Leshen", 5, 0, swok=[vp(2)], swbad=[fate(1, per=True)])
_m("EBC_6", "Draug", 4, 3, before=[rfate("adj")], swok=[vp(2)], shbad=[fate_each("all")])
_m("EBC_7", "Dagon", 4, 4, before=[custom("drain_charges", 1)], swok=[vp(2)], shbad=[hurt(s=2)])
_m("EBC_8", "Frightener", 4, 3, before=[fate_row("travel")], swok=[vp(2)], shbad=[hurt(s=2)])

# ------------------------------------------------------------------------------------------------ good fortune


def _g(cid: str, title: str, abil: list, keep: int = 0) -> None:
    """keep: the card is played during the hero's turn and stays, face up, with that many markers to spend later."""
    GOOD[cid] = {"id": cid, "title": title, "abil": [ab("turn", mod="keep"), *abil] if keep else abil, "keep": keep}


_g("GFC_1", "Hooded Traveler", [ab("delay", [custom("stop_delay")], plus=({"g": 1}, [custom("force_delay")], False))])
_g(
    "GFC_2",
    "A Package from Nenneke",
    [ab("turn", [custom("nenneke")], plus=({"g": 1}, [custom("nenneke_plus")], False))],
)
_g("GFC_3", "Bodyguard", [ab("battle", cost={"ch": 1}, mod="reroll1")], keep=3)
_g(
    "GFC_4",
    "Sheldon Skaggs",
    [ab("quests", [custom("quest_extra", 2)], plus=({"g": 1}, [custom("quest_extra", 3)], True))],
)
_g("GFC_5", "Teleri Drouhard", [ab("turn", [gold(5)])])
_g("GFC_6", "Siegfried of Denesle", [ab("turn", [unfate(3)], plus=({"g": 1}, [unfate(1, "region")], False))])
_g("GFC_7", "Vesemir", [ab("turn", [devcard(3, 1)], plus=({"g": 2}, [devcard(3, 2)], True))])
_g("GFC_8", "A Dwarven Armorer", [ab("battle", cost={"ch": 1}, give={"sh": 1})], keep=3)
_g("GFC_9", "A Fine Meal", [ab("turn", [heal(1), unfate(1)], plus=({"g": 1}, [heal(0, 1), unfate(1)], True))])
_g("GFC_10", "A Healer's Tools", [ab("rest", [custom("heal_one")], cost={"ch": 1})], keep=3)
_g("GFC_11", "Yaren Bolt", [ab("turn", [charge(1, 99)], plus=({"g": 1}, [charge(1, 1)], False))])
_g("GFC_12", "Excellent Weather", [ab("encounter", [custom("ignore_all")])])
_g("GFC_13", "Zoltan and His Band", [ab("turn", [custom("zoltan")], plus=({"g": 2}, [custom("zoltan")], False))])
_g("GFC_14", "Madame Carole", [ab("turn", [custom("carole")], plus=({"g": 3}, [custom("carole_pick")], True))])
_g("GFC_15", "News About an Old Friend", [ab("turn", [lead("r", "b", "p")], plus=({"g": 2}, [anyl(1)], False))])
_g("GFC_16", "Information Broker", [ab("turn", [custom("broker")])])
_g(
    "GFC_17",
    "Brigida Papebrock",
    [ab("turn", [custom("lead_same", 2)], plus=({"g": 1}, [custom("lead_same", 3)], True))],
)
_g("GFC_18", "Iorveth", [ab("investigate", [custom("iorveth")], plus=({"g": 2}, [custom("iorveth_all")], True))])
_g("GFC_19", "A Meeting with Shani", [ab("invdraw", [custom("shani")], plus=({"g": 1}, [custom("shani_plus")], False))])
_g("GFC_20", "Friend of the Dryads", [ab("travel", [custom("dryads")])])

# ------------------------------------------------------------------------------------------------ development


def _d(
    cid: str, title: str, trait: str, abil: list, ch0: int = 0, chargeable: bool = True, friend: bool = False
) -> None:
    DEV[cid] = {
        "id": cid,
        "title": title,
        "trait": trait,
        "abil": abil,
        "ch0": ch0,
        "chargeable": chargeable,
        "friend": friend,
        "hero": {"G": "geralt", "T": "triss", "D": "dandelion", "Y": "yarpen"}[cid[2]],
    }


B = "battle"
_d("XPGC_1", "Quen", "Witcher Sign", [ab(B, cost={"sign": 1}, give={"sh": 2}, once=B)], chargeable=False)
_d("XPGC_2", "Igni", "Witcher Sign", [ab(B, cost={"sign": 1}, give={"sw": 2}, once=B)], chargeable=False)
_d("XPGC_3", "Heliotrop", "Witcher Sign", [ab(B, cost={"sign": 1}, mod="dbl_sh", once=B)], chargeable=False)
_d("XPGC_4", "Yrden", "Witcher Sign", [ab(B, cost={"sign": 1}, give={"sp": 1}, once=B)], chargeable=False)
_d("XPGC_5", "Aard", "Witcher Sign", [ab(B, cost={"sign": 1}, mod="dbl_sw", once=B)], chargeable=False)
_d("XPGC_6", "Axii", "Witcher Sign", [ab(B, cost={"sign": 1}, mod="sh_sw", once=B)], chargeable=False)
_d("XPGC_7", "Blizzard Potion", "Potion", [ab("start", cost={"ch": 1}, mod="no_before", once=B)])
_d("XPGC_8", "Brock Potion", "Potion", [ab("start", cost={"ch": 1}, mod="reroll_battle", once=B)])
_d("XPGC_9", "Petri's Philtre", "Potion", [ab("start", cost={"ch": 1}, give={"sign": 1}, once=B)])
_d(
    "XPGC_10",
    "Maribor Forest",
    "Potion",
    [ab("start", cost={"ch": 1}, give=[{"sw": 1}, {"sh": 1}, {"sp": 1}], once=B)],
)
_d("XPGC_11", "De Vries' Extract", "Potion", [ab("start", cost={"ch": 1}, give={"sp": 2}, once=B)])
_d("XPGC_12", "White Raffard's Decoction", "Potion", [ab("start", cost={"ch": 1}, mod="no_wound", once=B)])
_d("XPGC_13", "Zeugl's Vigor", "Potion", [ab("start", cost={"ch": 1}, mod="reroll_hero", once=B)])
_d("XPGC_14", "Witcher Medallion", "Witcher Gear", [ab(B, cost={"ff": 1}, give={"sign": 1}, once=B)], chargeable=False)
_d("XPGC_15", "Anathema", "Witcher Gear", [ab(B, cost={"w": 1}, give={"sw": 2}, once=B)], chargeable=False)

_d("XPTC_1", "Crow's Shroud", "Spell", [ab("encounter", [custom("ignore_all")], cost={"ch": 1})], ch0=1)
_d("XPTC_2", "Aenye", "Spell", [ab("turn", [unfate("all")], cost={"ch": 1})], ch0=1)
_d("XPTC_3", "Hailstorm", "Spell", [ab(B, cost={"sp": 1, "ch": 1}, give={"sw": 2, "sh": 2})], ch0=1)
_d("XPTC_4", "Alzur's Thunder", "Spell", [ab(B, cost={"sp": 1, "ch": 1}, give={"sw": 4})], ch0=1)
_d("XPTC_5", "Alzur's Shield", "Spell", [ab(B, cost={"sp": 1, "ch": 1}, give={"sh": 4})], ch0=1)
_d("XPTC_6", "Teleportation", "Spell", [ab("travel", [custom("teleport")], cost={"ch": 1})], ch0=1)
_d("XPTC_7", "Wall of Flame", "Spell", [ab(B, cost={"ch": 1}, give={"sw": 1, "sh": 1}, once=B)], ch0=1)
_d("XPTC_8", "Place of Power", "Spell", [ab(B, cost={"ch": 1}, give={"sp": 1}, once=B)], ch0=1)
_d("XPTC_9", "Divination", "Spell", [ab("turn", [custom("divination")], cost={"ch": 1})], ch0=1)
_d(
    "XPTC_10",
    "Dimeritium Amulet",
    "Magical Object",
    [ab(B, cost={"sp": 1}, give=[{"sw": 1}, {"sh": 1}, {"sp": 2}], once=B)],
    chargeable=False,
)
_d("XPTC_11", "Magic Tome", "Magical Object", [ab("passive", mod="tome")], chargeable=False)
_d("XPTC_12", "Crystal Ball", "Magical Object", [ab("quests", [custom("quest_extra", 1)])], chargeable=False)
_d("XPTC_13", "Dowsing Rod", "Magical Object", [ab("investigate", [roll(ok=[gold(2)])], cost={"ch": 1})], ch0=3)
_d("XPTC_14", "Amulet of Power", "Magical Object", [ab(B, cost={"ch": 1}, give={"sp": 1}, once=B)], ch0=3)
_d("XPTC_15", "Lodge Ring", "Magical Object", [ab("spell", [custom("lodge_ring")], cost={"ch": 1})], ch0=3)

_d("XPDC_1", "Vincent Meis", "Friend", [ab(B, cost={"ch": 1}, give={"sh": 1})], friend=True)
_d(
    "XPDC_2",
    "Codringher",
    "Friend",
    [ab("investigate", [custom("codringher")], cost={"ch": 1}, once="turn")],
    friend=True,
)
_d("XPDC_3", "Cahir", "Friend", [ab(B, cost={"ch": 1}, give={"sw": 1})], friend=True)
_d("XPDC_4", "Blasco Grant", "Friend", [ab("encounter", [custom("ignore_monsters")], cost={"ch": 1})], friend=True)
_d("XPDC_5", "Vernon Roche", "Friend", [ab("quests", [custom("quest_extra", 1)], cost={"ch": 1})], friend=True)
_d("XPDC_6", "Bernie Hofmeier", "Friend", [ab("turn", [custom("bernie")], cost={"ch": 1}, once="turn")], friend=True)
_d("XPDC_7", "Carmen", "Friend", [ab("gf_discard", [custom("carmen")], cost={"ch": 1})], friend=True)
_d("XPDC_8", "Enchanting Voice", "Skill", [ab("passive", mod="voice")], chargeable=False)
_d("XPDC_9", "Myhrman", "Friend", [ab("turn", [custom("myhrman")], cost={"ch": 1}, once="turn")], friend=True)
_d("XPDC_10", "Shani", "Friend", [ab("turn", [custom("heal_one")], cost={"ch": 1}, once="turn")], friend=True)
_d("XPDC_11", "Epic Ballad", "Skill", [ab("passive", mod="ballad")], chargeable=False)
_d("XPDC_12", "Half a Century of Poetry", "Skill", [ab("passive", mod="poetry")], chargeable=False)
_d("XPDC_13", "Clever Minstrel", "Skill", [ab(B, cost={"dg": 1}, give={"sh": 2}, once=B)], chargeable=False)
_d("XPDC_14", "Silver Tongue", "Skill", [ab("turn", [proof("p")], cost={"g": 5}, once="turn")], chargeable=False)
_d("XPDC_15", "Winning Smile", "Skill", [ab("passive", mod="smile")], chargeable=False)

_d("XPYC_1", "Dimeritium Helmet", "Armor", [ab(B, cost={"ch": 1}, give={"sh": 1, "sp": 1}, once=B)])
_d("XPYC_2", "Large Shield", "Armor", [ab(B, cost={"ch": 1}, give={"sh": 2}, once=B)])
_d("XPYC_3", "Dwarven Chainmail", "Armor", [ab(B, cost={"ch": 1}, mod="prevent", once=B)])
_d("XPYC_4", "Mahakam Battle Hammer", "Weapon", [ab(B, cost={"ch": 1}, give=[{"sw": 1}, {"sh": 2}], once=B)])
_d("XPYC_5", "Mahakam Battle Axe", "Weapon", [ab(B, cost={"ch": 1}, give={"sw": 2}, once=B)])
_d("XPYC_6", "D'yaebl", "Weapon", [ab(B, cost={"ch": 1}, give={"sw": 1, "sh": 1}, once=B)])
_d("XPYC_7", "G'valchir", "Weapon", [ab(B, cost={"ch": 1}, give=[{"sw": 2}, {"sh": 1}], once=B)])
_d("XPYC_8", "Temerian Dagger", "Weapon", [ab(B, cost={"ch": 1}, mod="reroll_blank", once=B)])
_d("XPYC_9", "Keg", "Item", [ab("turn", [heal(1)], cost={"ch": 1}, once="turn")])
_d("XPYC_10", "Dwarven Amulet", "Item", [ab(B, cost={"ch": 1}, give={"sp": 1}, once=B)])
_d(
    "XPYC_11",
    "Diplomatic Immunity",
    "Item",
    [
        ab("action", [custom("ignore_sheet_fate")], cost={"ch": 1}),
        ab("encounter", [custom("ignore_ff")], cost={"ch": 1}),
    ],
)
_d("XPYC_12", "Dwarven Banner", "Item", [ab("command", [custom("banner")], cost={"ch": 1})])
_d("XPYC_13", "Dwarven Maps", "Item", [ab("quests", [custom("quest_extra", 1)], cost={"ch": 1})])
_d("XPYC_14", "Ancient Signet", "Item", [ab("turn", [custom("signet")], cost={"ch": 1}, once="turn")])
_d("XPYC_15", "Dwarven Chronicles", "Item", [ab("complete", [custom("chronicles")], cost={"ch": 1})])

COMPANION["XPYTC_1"] = {"id": "XPYTC_1", "title": "Yannic Brass", "ops": [custom("yannic")]}
COMPANION["XPYTC_2"] = {"id": "XPYTC_2", "title": "Xavier Moran", "ops": [gold(1)]}
COMPANION["XPYTC_3"] = {"id": "XPYTC_3", "title": "Regan Dahlberg", "ops": [custom("drive_off")]}
COMPANION["XPYTC_4"] = {"id": "XPYTC_4", "title": "Paulie Dahlberg", "ops": [charge(1, 2)]}

HERO_DEV = {h: [c for c in DEV if DEV[c]["hero"] == h] for h in ("geralt", "triss", "dandelion", "yarpen")}
DECK_IDS = {
    "quest": {k: [c for c in QUEST if QUEST[c]["deck"] == k] for k in "cmd"},
    "inv": {col: [c for c in INV if INV[c]["col"] == col] for col in "rbp"},
}
ALL: dict[str, Card] = {**QUEST, **INV, **FATE, **GOOD, **MONSTER, **DEV, **COMPANION}
assert len(ALL) == 322, len(ALL)
