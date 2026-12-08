"""The four Bonus-space medallions of the Quest of the Ring track (each centred on 0,0, about 44 units across).

Every kind has its own hue AND its own silhouette, so they read without colour: Coin = round, Unit = hexagon,
Another turn = diamond, Remove a Fortress = heater shield. The lane's colour (gold road / red glass) is the thin outer
rim, taken from the CSS variable --qt set on the disc. No ids and no gradients (many copies live in one page).
"""

TEXT = {
    "coin": "Take 1 Coin",
    "unit": "Place 1 Unit in any region",
    "turn": "Take another turn after this one",
    "fortress": "Remove 1 enemy Fortress from any region",
}

INK = "#140d07"

# silhouettes: (path d for the outer rim, scale of the inner face relative to it)
SHAPES = {
    "coin": "M0 -21 A21 21 0 1 1 0 21 A21 21 0 1 1 0 -21Z",
    "unit": "M0 -22 L19 -11 V11 L0 22 L-19 11 V-11Z",
    "turn": "M0 -23 L23 0 L0 23 L-23 0Z",
    "fortress": "M-17.5 -18 H17.5 V2 C17.5 11.5 9 17 0 21.5 C-9 17 -17.5 11.5 -17.5 2Z",
}
# the face colours: (fill, darker lower half, highlight line)
HUE = {
    "coin": ("#e0a21c", "#a96f0c", "#ffe48a"),
    "unit": ("#2f78c4", "#1a4a86", "#9fd0ff"),
    "turn": ("#1fa58c", "#0f6a5c", "#9af0da"),
    "fortress": ("#c2362a", "#7a1710", "#ff9a86"),
}
# optical centre of the pictogram inside each silhouette
SHIFT = {"coin": (0, 0), "unit": (0, 0), "turn": (0, 0), "fortress": (0, -1)}


def body(kind: str) -> str:
    d = SHAPES[kind]
    fill, dark, light = HUE[kind]
    o = f'<path d="{d}" transform="translate(0 2)" fill="#000" opacity=".4" stroke="#000" stroke-width="3" stroke-linejoin="round"/>'
    # lane rim (the lane's colour), a dark gap, then the coloured face
    o += f'<path d="{d}" fill="var(--qt,#e8c76a)" stroke="var(--qt,#e8c76a)" stroke-width="1.5" stroke-linejoin="round"/>'
    o += f'<path d="{d}" transform="scale(.9)" fill="{INK}" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"/>'
    o += f'<path d="{d}" transform="scale(.84)" fill="{fill}" stroke="{fill}" stroke-width="1.6" stroke-linejoin="round"/>'
    o += f'<path d="{d}" transform="scale(.76)" fill="none" stroke="{light}" stroke-width="1.1" stroke-linejoin="round" opacity=".4"/>'
    return o


def coin() -> str:
    # a gold coin, stamped with a bold 1 inside a ring
    o = '<circle r="12.6" fill="#7a4a06"/><circle r="11.6" fill="#ffd84a" stroke="#fff3b0" stroke-width=".9"/>'
    o += '<circle r="8.6" fill="#f2b92a" stroke="#a9690a" stroke-width="1.5"/>'
    o += f'<path d="M-3.4 -3.4 L1.4 -6.6 V6.4 M-3 6.4 H5.6" fill="none" stroke="#7a4a06" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>'
    o += '<path d="M-8.6 -4 A9.6 9.6 0 0 1 -2 -9.2" fill="none" stroke="#fffbe0" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>'
    return o


def unit() -> str:
    # a spearman on a little region tile, with a bold "+" (one more unit, put it anywhere on the map)
    o = '<path d="M2 7.4 L13.4 11.2 L2 16 L-9.4 11.2Z" fill="#d6e8fc" stroke="#0e2d58" stroke-width="1.5" stroke-linejoin="round"/>'
    o += '<path d="M-9.4 11.2 L2 16 L13.4 11.2 V13.4 L2 18.2 L-9.4 13.4Z" fill="#6f9fd6" stroke="#0e2d58" stroke-width="1.2" stroke-linejoin="round"/>'
    # spear
    o += '<path d="M10.6 10 V-9" stroke="#0e2d58" stroke-width="4" stroke-linecap="round"/><path d="M10.6 10 V-9" stroke="#fff4d0" stroke-width="2" stroke-linecap="round"/>'
    o += '<path d="M10.6 -16.4 L13.6 -9.2 H7.6Z" fill="#fff4d0" stroke="#0e2d58" stroke-width="1.3" stroke-linejoin="round"/>'
    # figure: head with a helm, body, a round-topped shield
    o += '<circle cx="2" cy="-8.4" r="4.6" fill="#fff4d0" stroke="#0e2d58" stroke-width="1.5"/><path d="M-2.4 -9.2 A4.4 4.4 0 0 1 6.4 -9.2Z" fill="#9fb4cf" stroke="#0e2d58" stroke-width="1.2" stroke-linejoin="round"/>'
    o += '<path d="M-6 11 V-1 Q-6 -3.6 -3.2 -3.6 H7.2 Q10 -3.6 10 -1 V11 Q2 13.4 -6 11Z" fill="#fff4d0" stroke="#0e2d58" stroke-width="1.5" stroke-linejoin="round"/>'
    o += '<path d="M-5.4 0 H9.4 V5.6 Q9.4 9.6 2 11.6 Q-5.4 9.6 -5.4 5.6Z" fill="#2f78c4" stroke="#0e2d58" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 1.4 L3.3 4 L6 5.2 L3.3 6.4 L2 9 L0.7 6.4 L-2 5.2 L0.7 4Z" fill="#fff4d0" stroke="#fff4d0" stroke-width=".8" stroke-linejoin="round"/>'
    # the plus
    o += '<path d="M-10.6 -13.6 V-5.6 M-14.6 -9.6 H-6.6" stroke="#0e2d58" stroke-width="6.2" stroke-linecap="round"/><path d="M-10.6 -13.6 V-5.6 M-14.6 -9.6 H-6.6" stroke="#ffd84a" stroke-width="3.4" stroke-linecap="round"/>'
    return o


def turn() -> str:
    # a bold circular arrow ("again") round a stamped 2
    import math

    r = 10.6
    pt = lambda a: (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))  # noqa: E731
    (x0, y0), (x1, y1) = pt(-6), pt(258)
    arc = f"M{x0:.1f} {y0:.1f} A{r} {r} 0 1 1 {x1:.1f} {y1:.1f}"
    # arrowhead at the end of the arc, pointing clockwise
    tx, ty = -math.sin(math.radians(258)), math.cos(math.radians(258))
    nx, ny = math.cos(math.radians(258)), math.sin(math.radians(258))
    tip = (x1 + tx * 9, y1 + ty * 9)
    b1 = (x1 + nx * 7, y1 + ny * 7)
    b2 = (x1 - nx * 7, y1 - ny * 7)
    head = f"M{tip[0]:.1f} {tip[1]:.1f} L{b1[0]:.1f} {b1[1]:.1f} L{b2[0]:.1f} {b2[1]:.1f}Z"
    o = f'<path d="{arc}" fill="none" stroke="#0a3d34" stroke-width="7" stroke-linecap="butt"/><path d="{head}" fill="#0a3d34" stroke="#0a3d34" stroke-width="3" stroke-linejoin="round"/>'
    o += f'<path d="{arc}" fill="none" stroke="#f2fff9" stroke-width="4" stroke-linecap="butt"/><path d="{head}" fill="#f2fff9" stroke="#f2fff9" stroke-width="1" stroke-linejoin="round"/>'
    two = "M-3.8 -3.4 Q-3.4 -6.2 0 -6.2 Q3.6 -6.2 3.6 -3 Q3.6 -1 1.2 1.2 L-3.9 6 H4.1"
    o += f'<path d="{two}" fill="none" stroke="#0a3d34" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/><path d="{two}" fill="none" stroke="#ffe27a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    return o


def fortress() -> str:
    # a crenellated tower whose top has been smashed, a red crack down it, and the blow's burst
    o = '<path d="M-9 14 V-3 H-10.6 V-10 H-5.4 V-6.6 H-2 V-10 H1.6 L4.4 -3.8 L2.6 -1 L6.4 1.6 L4.4 4.4 H9 V14Z" fill="#efe6d2" stroke="#2a0b08" stroke-width="1.6" stroke-linejoin="round"/>'
    o += '<path d="M-2.2 14 V8.4 A2.8 2.8 0 0 1 3.4 8.4 V14Z" fill="#4a1410"/>'
    o += '<path d="M2.6 -1 L-0.6 3.4 L2.4 5.8 L-0.8 10" fill="none" stroke="#d6281a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
    o += '<path d="M11 -15.6 L12.4 -10.6 L17 -11 L13.6 -7.4 L15.8 -3.2 L11.2 -5 L9.4 -0.6 L8.4 -5.6 L4 -6.4 L7.8 -9.2 L6.6 -13.6 L9.4 -10.8Z" fill="#ffc83a" stroke="#7a2b06" stroke-width="1.3" stroke-linejoin="round"/>'
    return o


PICTO = {"coin": coin, "unit": unit, "turn": turn, "fortress": fortress}


def medal(kind: str) -> str:
    dx, dy = SHIFT[kind]
    return f'<g transform="scale(1.1)">{body(kind)}<g transform="translate({dx} {dy}) scale(.95)">{PICTO[kind]()}</g></g>'
