"""The four Bonus-space medallions of the Quest of the Ring track (each centred on 0,0, about 48 units across).

Every kind has its own hue AND its own silhouette, so they read without colour: Coin = round, Unit = hexagon,
Another turn = diamond, Remove a Fortress = heater shield. Each is a jewel: the lane's colour (gold road / red glass,
the CSS variable --qt set on the disc) as a hairline, a dark edge, a glossy gold rim (bright top left, deep orange bottom
right), a dark inner edge and a saturated face lit from the top left, then one bold pictogram (gold coin "+1", white
standee with a gold "+", white circular arrow round a gold "1", stone tower struck by a red X). No ids and no gradients
(many copies live in one page, some in their own <svg>): the depth is built from offset copies of the same shape.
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
# the face colours: (deep edge, base, light centre)
HUE = {
    "coin": ("#5a1a0c", "#9a3216", "#cf5a2a"),
    "unit": ("#0e2a5c", "#1e5aa8", "#4a90dc"),
    "turn": ("#063a32", "#127a66", "#38b89a"),
    "fortress": ("#2a0c36", "#5e2478", "#9454b0"),
}
# optical centre of the pictogram inside each silhouette
SHIFT = {"coin": (0, 0), "unit": (0.6, 0.6), "turn": (0, 0.6), "fortress": (0, 0.6)}
SIZE = {"coin": 0.9, "unit": 0.98, "turn": 0.9, "fortress": 0.9}


def _s(d: str, scale: float, dx: float = 0, dy: float = 0, **attrs: str) -> str:
    t = f"translate({dx} {dy}) scale({scale})" if dx or dy else f"scale({scale})"
    a = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
    return f'<path d="{d}" transform="{t}" {a}/>'


def body(kind: str) -> str:
    d = SHAPES[kind]
    deep, base, light = HUE[kind]
    j = 'stroke-linejoin="round"'
    o = f'<path d="{d}" transform="translate(0 2.2)" fill="#000" opacity=".45" stroke="#000" stroke-width="3" {j}/>'
    # the lane's hairline, then a dark edge
    o += f'<path d="{d}" fill="var(--qt,#e8c76a)" stroke="var(--qt,#e8c76a)" stroke-width="1.6" {j}/>'
    o += _s(d, 0.95, fill=INK, stroke=INK, stroke_width="1")
    # glossy gold rim: dark orange (bottom right) under a pale gold (top left) under the mid gold
    o += _s(d, 0.9, fill="#7a4208")
    o += _s(d, 0.875, -0.9, -0.9, fill="#fff2b0")
    o += _s(d, 0.86, 0.3, 0.3, fill="#e2a632")
    # the inner dark edge and the face, lit from the top left
    o += _s(d, 0.75, fill=INK)
    o += _s(d, 0.71, fill=deep)
    o += _s(d, 0.62, -0.9, -1.1, fill=base)
    o += _s(d, 0.44, -2.2, -2.8, fill=light, opacity=".55")
    o += _s(d, 0.3, -3.2, -4.2, fill=light, opacity=".45")
    # a faint specular streak on the rim, top left
    o += _s(d, 0.83, fill="none", stroke="#fff", stroke_width="1", opacity=".25", stroke_dasharray="14 200", stroke_linecap="round")
    return o


def coin() -> str:
    # a gold coin with a milled edge, stamped "+1"
    o = f'<circle r="12.6" fill="{INK}"/><circle r="11.6" fill="#b8760e"/><circle cx="-.7" cy="-.7" r="10.8" fill="#ffe27a"/>'
    o += '<circle cx=".2" cy=".2" r="10.4" fill="#f0b630"/><circle r="10.9" fill="none" stroke="#8a520a" stroke-width="1.1" stroke-dasharray="1.2 1.1"/>'
    o += '<circle r="7.9" fill="#f6c440" stroke="#9a5e0c" stroke-width="1.4"/><circle cx="-.5" cy="-.5" r="8" fill="none" stroke="#fff3b8" stroke-width=".7" opacity=".8"/>'
    o += '<path d="M-8.2 -4.4 A9.4 9.4 0 0 1 -3.2 -8.9" fill="none" stroke="#fffbe6" stroke-width="1.7" stroke-linecap="round"/>'
    # "+1"
    o += '<path d="M-6.4 0.6 H-1.6 M-4 -1.8 V3" stroke="#5a2e04" stroke-width="2.1" stroke-linecap="round"/>'
    o += '<path d="M1.2 -2.6 L4 -4.8 V5.2" fill="none" stroke="#5a2e04" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    return o


def _plus(x: float, y: float, r: float = 4.8) -> str:
    o = f'<circle cx="{x}" cy="{y}" r="{r + 1}" fill="{INK}"/><circle cx="{x}" cy="{y}" r="{r}" fill="#e2a632"/>'
    o += f'<circle cx="{x - 0.5}" cy="{y - 0.5}" r="{r - 0.9}" fill="#ffd84a"/>'
    a = r * 0.58
    o += f'<path d="M{x - a} {y}H{x + a}M{x} {y - a}V{y + a}" stroke="#4a2604" stroke-width="2" stroke-linecap="round"/>'
    return o


def unit() -> str:
    # the Unit standee (a white stone slab with a pointed spire, like the game's pieces), a gold "+" badge
    stand = (
        "M-8.4 12 V-0.4 C-8.4 -3.4 -6.8 -5.4 -4.4 -5.8 C-3 -6 -2 -5.4 -1.4 -4.6 C-0.6 -5.2 0.4 -5.4 1.4 -5.2"
        " L3.4 -13.4 C3.6 -14 4.4 -14 4.6 -13.4 C5.8 -10 7 -6.4 7.4 -3.4 C8.2 -2.8 8.4 -1.8 8.4 -0.6 V12Z"
    )
    o = f'<path d="{stand}" fill="{INK}" stroke="{INK}" stroke-width="3.2" stroke-linejoin="round"/>'
    o += f'<path d="{stand}" fill="#98a6ba"/><path d="{stand}" transform="translate(-1 -.4) scale(.9)" fill="#f2f5fa"/>'
    o += '<path d="M-7 11 V-0.4 C-7 -2.4 -6 -3.8 -4.6 -4.2 M3.6 -11 L2.2 -5.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>'
    o += '<path d="M7 -1 V11 M-2.4 -3.4 C-1.8 -2.6 -1.6 -1.6 -1.6 -0.6" fill="none" stroke="#6e7e96" stroke-width="1.2" stroke-linecap="round"/>'
    o += _plus(-6.4, -10.4, 4.6)
    return o


def turn() -> str:
    # a bold clockwise arrow round a stamped gold "1"
    import math

    r = 10.2
    pt = lambda a, rr=r: (rr * math.cos(math.radians(a)), rr * math.sin(math.radians(a)))  # noqa: E731
    (x0, y0), (x1, y1) = pt(-28), pt(252)
    arc = f"M{x0:.2f} {y0:.2f} A{r} {r} 0 1 1 {x1:.2f} {y1:.2f}"
    a = math.radians(252)
    tx, ty = -math.sin(a), math.cos(a)
    nx, ny = math.cos(a), math.sin(a)
    tip = (x1 + tx * 8.6, y1 + ty * 8.6)
    b1 = (x1 + nx * 6.8 - tx * 0.6, y1 + ny * 6.8 - ty * 0.6)
    b2 = (x1 - nx * 6.8 - tx * 0.6, y1 - ny * 6.8 - ty * 0.6)
    head = f"M{tip[0]:.2f} {tip[1]:.2f} L{b1[0]:.2f} {b1[1]:.2f} L{b2[0]:.2f} {b2[1]:.2f}Z"
    o = f'<path d="{arc}" fill="none" stroke="{INK}" stroke-width="8.4"/><path d="{head}" fill="{INK}" stroke="{INK}" stroke-width="2.8" stroke-linejoin="round"/>'
    o += f'<path d="{arc}" fill="none" stroke="#a6b4c8" stroke-width="5.4"/><path d="{head}" fill="#a6b4c8"/>'
    (h0x, h0y), (h1x, h1y) = pt(150, r - 0.8), pt(250, r - 0.8)
    o += f'<path d="{arc}" fill="none" stroke="#fbfcff" stroke-width="3.6" transform="translate(-.5 -.5)"/><path d="{head}" fill="#fbfcff" transform="translate(-.4 -.4) scale(.97)"/>'
    o += f'<path d="M{h0x:.2f} {h0y:.2f} A{r - 0.8} {r - 0.8} 0 0 1 {h1x:.2f} {h1y:.2f}" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>'
    one = "M-2.4 -2.6 L1 -5.2 V5.4"
    o += f'<path d="{one}" fill="none" stroke="{INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    o += f'<path d="{one}" fill="none" stroke="#ffd84a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    return o


def fortress() -> str:
    # a white stone tower (shaded blue-grey on its right) struck through by a bold red X
    tower = "M-8 13 L-6.6 -3 H-8.6 V-12.6 H-4.6 V-9.4 H-1.8 V-12.6 H1.8 V-9.4 H4.6 V-12.6 H8.6 V-3 H6.6 L8 13Z"
    o = f'<path d="{tower}" fill="{INK}" stroke="{INK}" stroke-width="3.2" stroke-linejoin="round"/>'
    o += f'<path d="{tower}" fill="#f4f6fa"/><path d="M3.4 -3 L4.4 13 H8 L6.6 -3Z M5.2 -12.6 V-3 H8.6 V-12.6Z" fill="#8c9aae"/>'
    o += f'<path d="M-6.6 -3 H6.6" stroke="{INK}" stroke-width="1.2"/><path d="M-2.6 13 V8.6 A2.6 2.6 0 0 1 2.6 8.6 V13Z" fill="#2a2228"/>'
    o += '<path d="M-7 -11 V-4.4 M-5.4 -1 V11" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>'
    x = "M-6.8 -0.6 L7.4 12.6 M7.4 -0.6 L-6.8 12.6"
    o += f'<path d="{x}" stroke="{INK}" stroke-width="6.4" stroke-linecap="round"/><path d="{x}" stroke="#e0281c" stroke-width="3.8" stroke-linecap="round"/>'
    o += '<path d="M-7.2 -1.2 L6.8 11.8 M6.8 -1.4 L-7.2 11.8" stroke="#ff9480" stroke-width="1" stroke-linecap="round" opacity=".8"/>'
    return o


PICTO = {"coin": coin, "unit": unit, "turn": turn, "fortress": fortress}


def medal(kind: str) -> str:
    dx, dy = SHIFT[kind]
    return f'<g transform="scale(1.1)">{body(kind)}<g transform="translate({dx} {dy}) scale({SIZE[kind]})">{PICTO[kind]()}</g></g>'
