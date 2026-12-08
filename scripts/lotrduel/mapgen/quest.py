"""The Quest of the Ring: a winding road from the Nazgûl's gate to the fires of Mount Doom (space 0..28)."""
import math, random
from mapart import f

BONUS = {3: "coin", 6: "unit", 9: "turn", 12: "fortress", 17: "coin", 20: "unit", 23: "turn", 26: "fortress"}
W, H = 1000, 126
N = 29
def pos(i):
    x = 52 + i * (W - 150) / 28
    y = 84 + 12 * math.sin(i * .55 + .4) - (i / 28) * 5
    return x, y

def icon(kind, x, y):
    g = f'<g transform="translate({f(x)} {f(y)})" fill="none" stroke="#f6d663" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    if kind == "coin":
        g += '<circle r="7.5" fill="#f6d663" stroke="#8a6a12"/><circle r="4.4" fill="none" stroke="#8a6a12" stroke-width="1.2"/><path d="M-1.6 2.4 V-2.6 l3 -.2" stroke="#8a6a12" stroke-width="1.2"/>'
    elif kind == "unit":
        g += '<ellipse cx="0" cy="3.2" rx="7" ry="3.6" fill="#f6d663" stroke="#8a6a12" stroke-width="1"/><ellipse cx="0" cy="0" rx="7" ry="3.6" fill="#ffe9a0" stroke="#8a6a12" stroke-width="1"/>'
        g += '<path d="M0 -8 L2 -3 H-2Z" fill="#f6d663"/>'
    elif kind == "turn":
        g += '<path d="M-6 1 a6.5 6.5 0 1 1 3 5.4"/><path d="M-9 -3.5 L-6 1.5 L-1.4 -1.6" />'
    else:
        g += '<path d="M-5 5 V-3 h-1.5 v-4 h2.6 v1.6 h1.8 v-1.6 h1.8 v1.6 h1.8 v-1.6 h2.6 v4 H5 V5Z" fill="#f6d663" stroke="#8a6a12" stroke-width="1"/><path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke="#c4321f" stroke-width="2.4"/>'
    return g + "</g>"

def frodo(x, y):
    return (f'<g transform="translate({f(x)} {f(y)})"><ellipse cx="0" cy="17" rx="15" ry="4" fill="#000" opacity=".5"/>'
            '<circle r="19" fill="#1f3b22" stroke="#e8c76a" stroke-width="2.4"/><circle r="15.6" fill="#35603a" stroke="#142a17" stroke-width="1"/>'
            '<path d="M-9 11 Q-9 -2 0 -10 Q9 -2 9 11Z" fill="#2a4a2a" stroke="#0e1c10" stroke-width="1"/><path d="M-5 -1 Q0 -9 5 -1 Q5 5 0 6 Q-5 5 -5 -1Z" fill="#f0cfa0" stroke="#5a3b1a" stroke-width=".8"/>'
            '<circle cx="-1.8" cy="0.6" r=".9" fill="#2a1a0a"/><circle cx="1.8" cy="0.6" r=".9" fill="#2a1a0a"/>'
            '<circle cx="8" cy="9" r="5" fill="none" stroke="#f6d663" stroke-width="2.2"/><circle cx="8" cy="9" r="5" fill="none" stroke="#fff6bf" stroke-width=".7" opacity=".8"/></g>')

def nazgul(x, y):
    return (f'<g transform="translate({f(x)} {f(y)})"><ellipse cx="0" cy="17" rx="15" ry="4" fill="#000" opacity=".5"/>'
            '<circle r="19" fill="#130c0c" stroke="#c4321f" stroke-width="2.4"/><circle r="15.6" fill="#2b1618" stroke="#000" stroke-width="1"/>'
            '<path d="M-11 12 Q-12 -4 -3 -12 Q0 -14 3 -12 Q12 -4 11 12 Q0 8 -11 12Z" fill="#0b0707" stroke="#6a1a12" stroke-width="1"/>'
            '<path d="M-5 -3 Q0 -9 5 -3 Q5 4 0 5 Q-5 4 -5 -3Z" fill="#000"/><circle cx="-2" cy="-1" r="1.5" fill="#ff5a2a"/><circle cx="2" cy="-1" r="1.5" fill="#ff5a2a"/>'
            '<circle cx="-2" cy="-1" r="3.4" fill="url(#eyeglow)"/><circle cx="2" cy="-1" r="3.4" fill="url(#eyeglow)"/></g>')

def quest_svg(frodo_at=15, nazgul_at=2):
    pts = [pos(i) for i in range(N)]
    road = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in pts)
    # smooth it
    from mapart import smooth_path
    road = smooth_path(pts, closed=False)
    o = [f'<svg class="quest-svg" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">']
    o.append('''<defs>
<linearGradient id="qsky" x1="0" x2="1"><stop offset="0" stop-color="#365a3a"/><stop offset=".35" stop-color="#3b4a4a"/><stop offset=".7" stop-color="#4a2c26"/><stop offset="1" stop-color="#6a1f0e"/></linearGradient>
<linearGradient id="qfade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
<radialGradient id="doomglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".95"/><stop offset=".5" stop-color="#ff5a0a" stop-opacity=".4"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient>
<linearGradient id="qmg" gradientUnits="userSpaceOnUse" x1="0" x2="760"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="qm"><rect width="1000" height="150" fill="url(#qmg)"/></mask><clipPath id="qclip"><rect width="1000" height="126" rx="8"/></clipPath></defs>''')
    o.append('<g clip-path="url(#qclip)"><rect width="1000" height="126" fill="url(#qsky)"/>')
    # stars / embers
    r = random.Random(3)
    for _ in range(36):
        x = r.uniform(0, 1000); y = r.uniform(6, 60); k = x / 1000
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r.uniform(.5, 1.3))}" fill="{"#fff6d0" if k<.6 else "#ffb070"}" opacity="{f(r.uniform(.25,.7))}"/>')
    o.append('<g transform="scale(1 .84)">')
    # layers of hills: soft green shire → misty mountains → black teeth of Mordor
    o.append('<g mask="url(#qm)">')
    o.append('<path d="M0 108 Q60 80 130 96 T260 92 T400 100 L400 150 H0Z" fill="#2c4a2c" opacity=".8"/>')
    o.append('<path d="M0 120 Q80 98 160 112 T330 108 L330 150 H0Z" fill="#244024"/>')
    mt = "M100 150 L150 118 L190 96 L240 56 L270 80 L320 40 L370 82 L410 60 L470 96 L520 70 L580 100 L640 66 L700 100"
    o.append(f'<path d="{mt} L760 120 L800 150 H100Z" fill="#4c5058" opacity=".55"/>')
    o.append('</g>')
    o.append('<path d="M470 150 L520 118 L560 92 L590 70 L610 88 L640 54 L672 84 L700 62 L736 92 L770 70 L800 96 L830 84 L870 104 L1000 70 V150Z" fill="#2a1814"/>')
    o.append('<ellipse cx="930" cy="110" rx="150" ry="70" fill="url(#doomglow)" opacity=".8"/>')
    o.append('</g>')
    o.append('<rect width="1000" height="126" fill="url(#qfade)"/>')
    # the road
    o.append(f'<path d="{road}" fill="none" stroke="#120c07" stroke-width="27" stroke-linecap="round" opacity=".55" transform="translate(0 4)"/>')
    o.append(f'<path d="{road}" fill="none" stroke="#2a1d10" stroke-width="25" stroke-linecap="round"/>')
    o.append(f'<path d="{road}" fill="none" stroke="#c9ad74" stroke-width="20" stroke-linecap="round"/>')
    o.append(f'<path d="{road}" fill="none" stroke="#e6cf9a" stroke-width="14" stroke-linecap="round" opacity=".55"/>')
    # the Fellowship's way (behind Frodo) is worn dark; the part ahead is lit
    # spaces
    for i, (x, y) in enumerate(pts):
        if i in BONUS:
            o.append(f'<g><circle cx="{f(x)}" cy="{f(y)}" r="15.5" fill="#1b130b" stroke="#e8c76a" stroke-width="2.2"/><circle cx="{f(x)}" cy="{f(y)}" r="12.2" fill="#3a2a14" stroke="#8a6a24" stroke-width="1"/>{icon(BONUS[i], x, y)}</g>')
        elif i in (0, 28):
            pass
        else:
            o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="6.4" fill="#8a6c3c" stroke="#2a1d10" stroke-width="1.6"/><circle cx="{f(x-1)}" cy="{f(y-1.2)}" r="2.2" fill="#e6cf9a" opacity=".55"/>')
        o.append(f'<text x="{f(x)}" y="{f(y+27)}" text-anchor="middle" font-family="Alegreya Sans,sans-serif" font-weight="700" font-size="9.5" fill="#f3e7c0" opacity=".55">{i}</text>')
    # the Nazgûl's gate (space 0) and Mount Doom (space 28)
    x0, y0 = pts[0]
    o.append(f'<g transform="translate({f(x0)} {f(y0)})"><circle r="16" fill="#150d0c" stroke="#c4321f" stroke-width="2"/><path d="M-8 9 V-3 a8 8 0 0 1 16 0 V9Z" fill="#050303" stroke="#6a1a12" stroke-width="1"/></g>')
    x1, y1 = pts[28]
    o.append(f'<g transform="translate({f(x1+6)} {f(y1+12)})"><ellipse cx="0" cy="4" rx="46" ry="8" fill="#000" opacity=".45"/>'
             '<path d="M-48 2 L-26 -22 L-12 -44 L-6 -70 L6 -70 L12 -44 L28 -22 L50 2Z" fill="#3a2a26" stroke="#120a08" stroke-width="1.4"/>'
             '<path d="M6 -70 L12 -44 L28 -22 L50 2 L14 2 L9 -34Z" fill="#000" opacity=".4"/>'
             '<path d="M-7 -70 Q0 -78 7 -70 L4 -62 Q0 -58 -4 -62Z" fill="#ffd36a"/><path d="M-2 -62 Q-6 -44 -12 -24 M2 -60 Q8 -40 4 -16" stroke="#ff8a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
             '<circle cx="0" cy="-70" r="12" fill="url(#doomglow)"/></g>')
    # distance between the two
    xa, ya = pts[nazgul_at]; xb, yb = pts[frodo_at]
    mid = (xa + xb) / 2; top = min(ya, yb) - 46
    gap = frodo_at - nazgul_at
    o.append(f'<path d="M{f(xa)} {f(ya-22)} Q{f(mid)} {f(top-14)} {f(xb)} {f(yb-22)}" fill="none" stroke="#f6d663" stroke-width="1.6" stroke-dasharray="3 5" opacity=".85" stroke-linecap="round"/>')
    o.append(f'<g transform="translate({f(mid)} {f(top-4)})"><rect x="-62" y="-11" width="124" height="20" rx="10" fill="#150f09" stroke="#e8c76a" stroke-width="1.3"/><text y="3.5" text-anchor="middle" font-family="Cinzel,serif" font-weight="800" font-size="11" fill="#f6d663">{gap} SPACES APART</text></g>')
    o.append(nazgul(xa, ya - 3) + frodo(xb, yb - 3))
    o.append("</g></svg>")
    return "".join(o)

if __name__ == "__main__":
    open("quest.html", "w").write(f'<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Alegreya+Sans:wght@700&display=swap" rel="stylesheet"><body style="margin:0;background:#15110d">{quest_svg()}')
