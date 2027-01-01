"""Words for the cards: every card text shown to players is written here from the card's effect program, so the text
and the rules cannot drift apart. Icons are tokens in braces ({r} red lead, {gold}, {vp}, {sw} sword, {sh} shield,
{sp} ritual, {sign} witcher sign, {dg} dodge, {w} wound, {ws} severe wound, {ff} foul fate, {ch} marker, {en} monster,
{L} a lead of any colour); the client draws them as small pictures."""

from __future__ import annotations

import re
from typing import Any

from witcher.game import data as D

ROW = {"travel": "travel", "investigate": "investigate", "develop": "develop", "special": "hero", "rest": "rest"}
COLNAME = {"r": "red", "b": "blue", "p": "purple"}
TIERNAME = {"bronze": "bronze", "silver": "silver", "gold": "gold", "any": "any"}
TRAITS = {
    "lodge": "Lodge of Sorceresses",
    "nilf": "Nilfgaard",
    "aen": "Aen Seidhe",
    "lodge+nilf": "Lodge or Nilfgaard",
    "enemy_region": "monster in your region",
}
CUSTOM: dict[str, str] = {
    "place_short": "Place 1 {n} {en} in your region for each {sw} you are short",
    "rat_king": "Flip all your {w} to {ws}; with no {w}, suffer {w}",
    "pull_fate": "Move a {ff} from another region to yours",
    "remove_enemy": "Remove a {en} from any region",
    "protector": "Draw a good fortune card for each {sw} above 2; keep 1",
    "clear_charges": "Remove all {ch} from your development cards",
    "archery": "Roll the battle dice: {r} for each {sw}",
    "fate_to_region": "Move a {ff} from your sheet to any region",
    "swap_gain": "Receive 3 leads",
    "drain_charges": "Remove {n}{ch} from one of your development cards",
    "swap3": "Swap 3 leads for 3 of a colour you did not give",
    "lead_same": "Receive {n} leads of one colour",
    "ally": "The hero with most VP loses 2, you receive 2 VP",
    "poisoned": "Flip all {w} to {ws}; with no {w}, suffer {w}",
    "apparition": "Reveal the top card of each investigation deck: setbacks stay on top, the others are discarded",
    "betrayal": "Discard a good fortune card; with none, suffer {ff}",
    "disturbing_news": "Look at the top silver monster and place it face down in any region",
    "time_running": "Mark a side quest of yours as done, for no VP; with both done already, lose 2 VP",
    "dark_times": "Spend up to 3{ch} from one development card; suffer {ff} for each of the 3 you do not spend",
    "plague": "Each hero suffers {w}; then you flip one of your {w} to {ws}",
    "blackmail": "Place {ff} on the sheet of the hero with most VP",
    "full_moon": "Place 1 bronze {en} in each region without one; then each hero fights a {en} of their choice in their region",
    "multiply": "Swap each bronze {en} for a silver one",
    "lose_most_vp": "The hero with most VP loses 2 VP",
    "monster_move": "Move this monster to an adjacent region",
    "yannic": "Spend a lead to receive a lead of another colour",
    "drive_off": "Move a {en} or {ff} from your region to an adjacent one, if able",
    "stop_delay": "Prevent becoming delayed",
    "force_delay": "Another hero becomes delayed",
    "nenneke": "Remove a {ws} or up to 2 {w}",
    "nenneke_plus": "Remove 1 more {ws} or {w}",
    "quest_extra": "Draw {n} more quest card{s}, keep one",
    "heal_one": "Remove a {w} or {ws}",
    "ignore_all": "Ignore all obstacles in your region",
    "zoltan": "Remove a {ff} or {en} from any region",
    "carole": "Every other hero gives you a lead",
    "carole_pick": "Take a lead of your choice from every other hero",
    "broker": "Spend up to 3 leads or gold: receive as many",
    "iorveth": "Draw 2 more investigation cards, resolve 1",
    "iorveth_all": "Draw 2 more investigation cards, resolve all",
    "shani": "Discard all drawn setbacks",
    "shani_plus": "Draw an investigation card for each setback discarded",
    "dryads": "Move to any location instead",
    "no_move": "Do not move",
    "teleport": "Move along 1 or 2 more routes (these draw no foul fate card), then advance the war track",
    "divination": "Look at the top 2 cards of any deck: one stays on top, one goes under",
    "lodge_ring": "Put a {ch} back on that Spell",
    "codringher": "Draw 1 more investigation card, resolve 1",
    "ignore_monsters": "Ignore all {en} in your region",
    "bernie": "Complete the support quest of a hero elsewhere in your region",
    "carmen": "Take that card",
    "myhrman": "Remove a {ff} from your sheet: another hero in your region suffers {ff}",
    "ignore_sheet_fate": "Ignore the {ff} on your sheet",
    "ignore_ff": "Ignore the {ff} in your region",
    "banner": "Use one more companion; the same companion may be used twice",
    "signet": "Look at the top 2 foul fate or good fortune cards",
    "chronicles": "Receive 1 VP for each completed side and support quest",
}


BRIEF = {  # Yarpen's companions in a few icons: his tray has a line for each
    "yannic": "{L} → {L}",
    "drive_off": "{en}/{ff} away",
    "gold": "+1{gold}",
    "charge": "2× {ch}",
}

STAT = {"now": "sh"}  # which result the "for each ... short" of the clause being described counts


def clause_text(key: str, ops: Any) -> str:
    """A battle clause (swok, shbad, ...) as a phrase."""
    STAT["now"] = key[:2]
    try:
        return inline(ops)
    finally:
        STAT["now"] = "sh"


def lc1(t: str) -> str:
    """Lower-case the first letter only (icon tokens like {L} keep their case)."""
    return t[:1].lower() + t[1:] if t and not t.startswith("{") else t


def inline(ops: Any) -> str:
    """A list of ops as one phrase: "receive {r}, draw 1 card and become delayed"."""
    if not ops:
        return ""
    if isinstance(ops, tuple) and ops and isinstance(ops[0], str):
        ops = [ops]
    parts = [one(o) for o in ops]
    parts = [parts[0]] + [lc1(p) for p in parts[1:]]
    for i in range(len(parts) - 1, 0, -1):  # "receive {r} and receive 2{gold}": say the verb once
        for verb in ("receive ", "suffer "):
            if parts[i].startswith(verb) and parts[i - 1].lower().startswith(verb) and "for each" not in parts[i - 1]:
                parts[i] = parts[i][len(verb) :]
    return parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " and " + parts[-1]


DO = re.compile(r"\b(suffer|spend|lose|receive|roll|place|draw|discard)\b")


def theirs(ops: Any) -> str:
    """What other heroes do, in the third person: "Roll your hero dice. On a failure: suffer {w}" becomes "rolls their
    hero dice. On a failure: they suffer {w}"."""
    first, *rest = lc1(inline(ops)).replace("your ", "their ").split(". ")
    return ". ".join([DO.sub(r"\1s", first), *(DO.sub(r"they \1", r, count=1) for r in rest)])


def amounts(got: dict[str, int]) -> str:
    """What changed hands, for the log: "2 red leads, a blue proof and 3 gold" (keys: r b p, rp bp pp, g)."""
    out = []
    for c, name in COLNAME.items():
        for key, noun in ((c, "lead"), (c + "p", "proof")):
            if got.get(key):
                n = got[key]
                out.append(f"a {name} {noun}" if n == 1 else f"{n} {name} {noun}s")
    if got.get("g"):
        out.append(f"{got['g']} gold")
    return "nothing" if not out else out[0] if len(out) == 1 else ", ".join(out[:-1]) + " and " + out[-1]


def a_an(noun: str) -> str:
    return ("an " if noun[:1] in "aeiou" else "a ") + noun


def lead_slot(s: str) -> str:
    return "{L}" if len(s) == 3 else "/".join("{" + c + "}" for c in s)


def n_icon(n: int, icon: str) -> str:
    return ("{" + icon + "}") * n if n <= 3 else f"{n}{{{icon}}}"


def cost_text(c: dict[str, int]) -> str:
    out = []
    for k in ("r", "b", "p"):
        if c.get(k):
            out.append(n_icon(c[k], k))
    if c.get("any"):
        out.append(n_icon(c["any"], "L"))
    if c.get("g"):
        out.append(f"{c['g']}{{gold}}")
    for k in ("ch", "sp", "sign", "dg", "ff", "w", "sw", "sh"):
        if c.get(k):
            out.append(n_icon(c[k], k))
    return " ".join(out)


def pay_text(cost: dict[str, int]) -> str:
    """What using an ability takes: resources are spent, a wound or a foul fate token is suffered."""
    taken = {k: n for k, n in cost.items() if k in ("ff", "w")}
    spent = {k: n for k, n in cost.items() if k not in taken}
    parts = [f"{verb} {cost_text(c)}" for verb, c in (("spend", spent), ("suffer", taken)) if c]
    return " and ".join(parts)


def side_text(side: tuple[Any, ...]) -> str:
    """What a side quest of a quest card asks, in a few words."""
    _vp, kind, arg = side
    if kind == "go":
        return f"Go to {arg}"
    if kind == "defeat":
        return "Defeat a {en}"
    return "Spend " + cost_text(arg if kind == "lead" else {"g": arg})


def one(op: tuple[Any, ...]) -> str:
    k = op[0]
    if k == "lead":
        return "Receive " + " ".join(lead_slot(s) for s in op[1])
    if k == "gold":
        return f"Receive {op[1]}{{gold}}"
    if k == "vp":
        return f"Receive {op[1]} VP"
    if k == "losevp":
        return f"Lose {op[1]} VP"
    if k == "proof":
        return "Receive {" + op[1] + "p}"
    if k == "spend":
        return "Spend " + cost_text(op[1])
    if k == "hurt":
        w, s, per = op[1], op[2], op[3]
        parts = ([n_icon(w, "w")] if w else []) + ([n_icon(s, "ws")] if s else [])
        return "Suffer " + " and ".join(parts) + (f" for each {{{STAT['now']}}} short" if per else "")
    if k == "flip":
        return "Flip all your {w} to {ws}" if op[1] == "all" else f"Flip {op[1]} {{w}} to {{ws}}"
    if k == "heal":
        parts = (
            [("all " if op[1] == "all" else "") + n_icon(op[1] if isinstance(op[1], int) else 1, "w")] if op[1] else []
        )
        if op[2]:
            parts.append(("all " if op[2] == "all" else "") + n_icon(op[2] if isinstance(op[2], int) else 1, "ws"))
        return "Remove " + " and ".join(parts)
    if k == "fate":
        return f"Suffer {n_icon(op[1], 'ff')}" + (f" for each {{{STAT['now']}}} short" if op[2] else "")
    if k == "fate_row":
        return f"Place {{ff}} on your {ROW[op[1]]} action, if able"
    if k == "wound_row":
        return f"Place {{{'ws' if op[2] else 'w'}}} on your {ROW[op[1]]} action, if able"
    if k == "fate_each":
        return {
            "others": "Each other hero suffers {ff}",
            "all": "Each hero suffers {ff}",
            "region": "Each hero in your region suffers {ff}",
        }[op[1]]
    if k == "unfate":
        a = "all " if op[1] == "all" else f"up to {op[1]} " if op[1] > 1 else ""
        return (
            f"Remove {a}{{ff}} from "
            + {"sheet": "your sheet", "region": "your region", "each_region": "every region", "any_region": "a region"}[
                op[2]
            ]
        )
    if k == "rfate":
        return (
            "Place {ff} "
            + {
                "mine": "in your region",
                "adj": "in an adjacent region",
                "any": "in any region",
                "each": "in each region",
                "each_free": "in each region without one",
            }[op[1]]
            + (", if able" if op[3] else "")
        )
    if k == "ffcard":
        return f"Draw {op[1]} foul fate card" + ("s" if op[1] > 1 else "")
    if k == "gfcard":
        return f"Draw {op[1]} good fortune card" + ("s" if op[1] > 1 else "")
    if k == "devcard":
        return "Draw 1 development card" if op[1] == 1 else f"Draw {op[1]} development cards, keep {op[2]}"
    if k == "inv":
        deck = "an investigation deck" if op[1] is None else "the {" + op[1] + "} investigation deck"
        return f"Draw {op[2]} card{'s' if op[2] > 1 else ''} from {deck}" + (", resolve 1" if op[3] else "")
    if k == "reveal":
        deck = "from an investigation deck" if op[1] is None else "from the {" + op[1] + "} investigation deck"
        more = {"all": " and every revealed setback", "one": " and one revealed setback"}.get(op[3], "")
        return f"Reveal {op[2]} cards {deck}, resolve 1{more}, discard the rest"
    if k == "war":
        return "Advance the war track" + (" twice" if op[1] == 2 else "")
    if k == "delay":
        return "Become delayed"
    if k == "place":
        where = {
            "mine": "in your region",
            "adj": "in an adjacent region",
            "any": "in any region",
            "each": "in each region",
            "other": "each in a different region",
        }[op[2]]
        tier = "a monster of any kind" if op[1] == "any" else f"{op[3]} {TIERNAME[op[1]]} {{en}}"
        return f"Place {tier} {where}" + (" face up" if op[4] else "")
    if k == "charge":
        return (
            "Place {ch} on each of your development cards"
            if op[2] == 99
            else f"Place {n_icon(op[1], 'ch')} on "
            + (f"each of up to {op[2]} of your development cards" if op[2] > 1 else "a development card")
        )
    if k == "goto":
        return f"Move to {op[1]}"
    if k == "travel":
        return "Move along 1 or 2 routes"
    if k == "battle":
        return battle_text(op[1], op[2])
    if k == "roll":
        return roll_text(op)
    if k == "choose":
        opts = op[1]
        if len(opts) == 2 and not opts[1]:
            first = list(opts[0])
            if first and first[0][0] == "spend":
                rest = inline(first[1:])
                return f"You may spend {cost_text(first[0][1])}" + (f" to {lc1(rest)}" if rest else "")
            if first and first[0][0] == "delay":
                return "You may become delayed to " + lc1(inline(first[1:]))
            return "You may " + lc1(inline(first))
        if len(opts) == 2 and opts[0] and opts[0][0][0] == "spend" and len(opts[0]) > 1:
            return f"Spend {cost_text(opts[0][0][1])} to {lc1(inline(opts[0][1:]))}, or {lc1(inline(opts[1]))}"
        if len(opts) > 2 and not opts[-1]:
            return "You may " + ", or ".join(lc1(inline(o)) for o in opts[:-1])
        sep = ", or " if any(len(o) > 1 for o in opts) else " or "
        text = sep.join((lc1(inline(o)) if i else inline(o)) or "nothing" for i, o in enumerate(opts))
        return text.replace("from your sheet or remove {ff} from your region", "from your sheet or your region")
    if k == "times":
        return f"{describe(op[2]).rstrip('.')} for each {TRAITS.get(op[1], op[1])} card you have".replace(
            "for each monster in your region card you have", "for each {en} in your region"
        ).replace("for each discarded card you have", "for each valuable information card discarded")
    if k == "ifhero":
        return f"If you are {D.HEROES[op[1]]['name']}, {lc1(inline(op[2]))}"
    if k == "each_hero":
        return ("Each hero in your region " if len(op) > 2 and op[2] else "Each hero ") + theirs(op[1])
    if k == "others":
        return "Each other hero " + theirs(op[1])
    if k == "custom":
        if op[1] == "drain_charges" and len(op[2]) > 1:
            return f"Remove {op[2][0]}{{ch}} from your development cards for each {{{STAT['now']}}} short"
        t = CUSTOM.get(op[1], op[1])
        n = op[2][0] if op[2] else ""
        return t.replace("{n}", str(n)).replace("{s}", "s" if isinstance(n, int) and n > 1 else "")
    if k == "task":
        kind, arg = op[1], op[2]
        if kind == "go":
            what = f"Go to {arg}"
        elif kind == "act":
            what = (
                "Perform "
                + ("a travel action along 2 routes" if arg[0] == "travel2" else a_an(f"{ROW[arg[0]]} action"))
                + (" and spend " + cost_text(arg[1]) if arg[1] else "")
            )
        elif kind == "defeat":
            what = "Defeat " + ("a" if arg == "any" else "a " + arg) + " {en}"
        else:
            what = "Discard a valuable information card" if arg == "one" else "Discard valuable information cards"
        return f"Task: {what}. Reward: {lc1(inline(op[3]))}"
    if k == "keep_trait":
        return "Keep this card for its trait"
    if k == "discard_inv":
        return "Discard one of your investigation cards"
    if k == "discard_dev":
        return "Discard one of your development cards" + (f" (Triss: {op[2]}s first)" if op[2] else "")
    if k == "discard_gf":
        return "Discard a good fortune card"
    if k == "hold":
        return HOLD_TEXT[op[1]] + (lc1(describe(op[2]).rstrip(".")) if op[2] else "")
    if k == "goldfor":
        return f"Spend up to {op[1]}{{gold}}: " + (
            "for each, " + lc1(inline(op[3]))
            if op[2] == "each"
            else "for each, roll your hero dice and on a success " + lc1(inline(op[3]))
        )
    if k == "ifn":
        return f"If you have {op[2]} or more {TRAITS.get(op[1], op[1])} cards, {lc1(inline(op[3]))}"
    if k == "dvi":
        return "Discard a valuable information card"
    return k


HOLD_TEXT = {
    "sore_joints": "Roll 1 fewer hero die in battle. Discard this card when you complete a side, support or main quest",
    "dangerous_travel": "On your next travel action, before you move, ",
    "breakthrough": "When you develop, roll your hero dice: on a success place {ch} here; at 2{ch} receive {b}{b} and discard this card",
    "urgent_pursuit": "When you travel, roll your hero dice: on a success place {ch} here; at 3{ch} receive {b}{b}{b} and discard this card",
    "hide_seek": "When you travel, roll your hero dice: on a success receive {p}{p} and discard this card",
    "bad_luck": "In your next battle, do not roll 1 of your hero dice",
    "unexpected_enemy": "Your next good fortune card is not drawn: discard this card instead",
    "restless": "Your next rest action does nothing: discard this card instead",
}


def roll_text(op: tuple[Any, ...]) -> str:
    times, ok, bad, none = op[1], op[2], op[3], op[4]
    t = "Roll your hero dice" + (f" {times} times" if isinstance(times, int) and times > 1 else "")
    parts = []
    if ok:
        parts.append(("Each success: " if times != 1 else "On a success: ") + lc1(inline(ok)))
    if bad:
        parts.append(("Each failure: " if times != 1 else "On a failure: ") + lc1(inline(bad)))
    if none:
        parts.append("With no success: " + lc1(inline(none)))
    return t + ". " + ". ".join(parts)


def battle_text(e: dict[str, int], cl: dict[str, Any]) -> str:
    stats = ""
    for k, icon, _word in D.outcome_order(e):
        stats += f"{e[k]}{{{icon}}} "
    lines = [text for _key, text in clause_lines(e, cl)]
    return ". ".join([f"Fight: {stats.strip()}", *lines])


CLAUSES = {
    "before": "Before rolling",
    "swok": "Successful {sw}",
    "swbad": "Failed {sw}",
    "shok": "Successful {sh}",
    "shbad": "Failed {sh}",
    "spok": "Successful {sp}",
    "spbad": "Failed {sp}",
}


def clause_lines(e: dict[str, int], cl: dict[str, Any]) -> list[tuple[str, str]]:
    """The outcome clauses of an enemy, in the order they are resolved: (key, words)."""
    keys = ["before", *(key + how for _stat, key, _word in D.outcome_order(e) for how in ("ok", "bad"))]
    return [(k, f"{CLAUSES[k]}: {clause_text(k, cl[k])}") for k in keys if cl.get(k)]


def describe(ops: Any) -> str:
    """One text for a list of ops."""
    if not ops:
        return ""
    if isinstance(ops, tuple) and ops and isinstance(ops[0], str):
        ops = [ops]
    parts = [one(o) for o in ops]
    for i in range(1, len(ops)):
        if ops[i - 1][0] == "roll":  # what follows a roll does not depend on it
            parts[i] = "Whatever the roll, " + lc1(parts[i])
    return ". ".join(p for p in parts if p) + "."


BRIBE = "Bribe, during your turn: spend 1{gold} to place {ch} here."  # Dandelion's own operation, on every Friend


def effect_text(a: dict[str, Any], ops: Any = None) -> str:
    if a["give"]:
        alts = a["give"] if isinstance(a["give"], list) else [a["give"]]
        return "produce " + " or ".join(" ".join(n_icon(n, k) for k, n in alt.items()) for alt in alts)
    if a["mod"]:
        return MODS.get(a["mod"], a["mod"])
    return lc1(inline(a["ops"] if ops is None else ops))


def use_text(a: dict[str, Any], plus: int = 0) -> str:
    """What using the ability costs and does, for the prompt that offers it (plus: with its extra cost)."""
    cost, ops, twice = dict(a["cost"]), list(a["ops"]), ""
    if plus and a["plus"]:
        extra, more, instead = a["plus"]
        for k, v in extra.items():
            cost[k] = cost.get(k, 0) + v
        if list(more) == ops and not instead:
            twice = ", twice"  # the extra cost buys the same once more
        else:
            ops = list(more) if instead else ops + list(more)
    text = effect_text(a, ops) + twice
    text = f"{pay_text(cost)}: {text}" if cost else text
    return text[:1].upper() + text[1:] + "."


def ability_text(a: dict[str, Any]) -> str:
    cost = pay_text(a["cost"])
    effect = effect_text(a)
    pre = {
        "battle": "In battle: ",
        "start": "At the start of battle: ",
        "encounter": "When you encounter obstacles: ",
        "travel": "When you travel: ",
        "investigate": "When you investigate: ",
        "invdraw": "When you draw investigation cards: ",
        "rest": "When you rest: ",
        "quests": "When you draw quest cards: ",
        "delay": "When you would become delayed: ",
        "complete": "When you complete a main quest: ",
        "action": "When you perform an action: ",
        "command": "When you command: ",
        "spell": "When you spend a {ch} from a Spell: ",
        "gf_discard": "When another hero discards a good fortune card: ",
    }.get(a["when"], "")
    if cost:  # "In battle, spend {sign}: produce {sh}{sh}"
        pre = pre.replace(": ", ", ")
    text = (pre + (f"{cost}: " if cost else "") + effect).strip()
    if a["plus"]:
        text += f". Also {pay_text(a['plus'][0])}: {lc1(inline(a['plus'][1]))}" + (" instead" if a["plus"][2] else "")
    if a["once"]:
        text += f" ({'once per battle' if a['once'] == 'battle' else 'once per turn'})"
    return text[:1].upper() + text[1:] + "."


MODS = {
    "dbl_sh": "each {sh} produces 1 more {sh}",
    "dbl_sw": "each {sw} produces 1 more {sw}",
    "sh_sw": "each {sh} produces a {sw}",
    "no_before": "ignore all before-rolling effects",
    "reroll_battle": "reroll any number of battle dice once",
    "reroll_hero": "reroll any number of hero dice once",
    "no_wound": "prevent all {w} from enemy effects",
    "reroll1": "reroll a battle die",
    "reroll_blank": "reroll all blank battle dice",
    "prevent": "prevent a {w} or {ws}",
    "keep": "during your turn, play this card and keep it with {ch}{ch}{ch} on it",
    "tome": "Prepare places an extra {ch}",
    "voice": "Sing: receive {b} instead of 2{gold}",
    "ballad": "when another hero in your region defeats a {en}, receive 2 VP for a gold one, 1 VP for a silver one",
    "poetry": "when another hero in your region completes a side, support or main quest, receive 1 VP",
    "smile": "when you complete a side, support or main quest, receive {gold}",
}
